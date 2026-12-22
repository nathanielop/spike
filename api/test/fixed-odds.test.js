import assert from 'node:assert/strict';
import test from 'node:test';

import { execute, validateQuery } from 'pave';

const { env } = process;

test(
  'fixed-odds betting',
  {
    skip:
      !env.SPIKE_TEST_DATABASE_URL &&
      'Set SPIKE_TEST_DATABASE_URL to a migrated local test database'
  },
  async t => {
    const url = new globalThis.URL(env.SPIKE_TEST_DATABASE_URL);
    assert.ok(['postgresql:', 'postgres:'].includes(url.protocol));
    assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
    assert.match(url.pathname, /^\/[a-zA-Z0-9_]+_test$/);
    assert.equal(url.search, '');
    Object.assign(env, {
      POSTGRES_CONNECTION_STRING: url.href,
      POSTGRES_DATABASE_NAME: url.pathname.slice(1),
      ALLOWED_EMAIL_DOMAINS: 'example.test',
      ID_ALPHABET:
        'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
      ID_SIZE: '12',
      SLACK_WEBHOOK_URL: ''
    });

    await import('#src/services/db.js');
    const { default: db } = await import('#src/constants/db.js');
    const { default: schema } = await import('#src/schema/index.js');
    const { default: createLoad } = await import(
      '#src/functions/create-load.js'
    );
    const { default: createId } = await import('#src/functions/create-id.js');
    const { default: PublicError } = await import(
      '#src/constants/public-error.js'
    );
    const fixture = await db.transaction();
    t.after(async () => {
      await fixture.rollback();
      await db.destroy();
    });

    for (const table of [
      'players',
      'seasons',
      'series',
      'seriesTeams',
      'seriesTeamMembers',
      'games',
      'bets',
      'bounties'
    ]) {
      await fixture.raw(
        'create temporary table ?? (like public.?? including defaults including indexes) on commit drop',
        [table, table]
      );
    }

    const seasonId = createId();
    const createdAt = new Date();
    await fixture('seasons').insert({
      id: seasonId,
      season: 1,
      createdAt,
      endsAt: new Date(Date.now() + 86400000)
    });
    const ids = Array.from({ length: 8 }, () => createId());
    await fixture('players').insert(
      ids.map((id, index) => ({
        id,
        name: 'Player ' + index,
        emailAddress: index + '@example.test',
        passwordHash: 'fixture',
        elo: 1000,
        points: 0,
        isActive: true,
        isAdmin: index === 0,
        isSuperAdmin: false,
        credits: 30000,
        createdAt
      }))
    );
    const history = Array.from({ length: 25 }, () => ({
      id: createId(),
      seasonId,
      bestOf: 1,
      createdAt,
      completedAt: createdAt
    }));
    const teams = history.flatMap(series =>
      [0, 1].map(() => ({
        id: createId(),
        seriesId: series.id,
        createdAt
      }))
    );
    await fixture('series').insert(history);
    await fixture('seriesTeams').insert(teams);
    await fixture('seriesTeamMembers').insert(
      teams.flatMap((team, i) =>
        [0, 1].map(offset => ({
          id: createId(),
          playerId: ids[(i % 2) * 2 + offset],
          seriesTeamId: team.id,
          createdAt
        }))
      )
    );

    const check = (name, verify) =>
      t.test(name, async subtest => {
        const tx = await fixture.transaction();
        subtest.after(() => tx.rollback());

        const run = async (index, query) => {
          const load = createLoad({ tx });
          const player = await load('players', ids[index]);
          return execute({
            type: 'root',
            schema,
            context: { load, player, shouldNotify: false },
            query: validateQuery({ query, schema, type: 'root' })
          });
        };
        const start = async (bestOf = 1) => {
          const {
            createSeriesAndGame: { createdSeries, createdGame }
          } = await run(0, {
            createSeriesAndGame: {
              $: {
                bestOf,
                players: ids
                  .slice(0, 4)
                  .map((id, i) => ({ id, team: Math.floor(i / 2) }))
              },
              createdSeries: { id: {}, teams: { id: {}, odds: {} } },
              createdGame: { id: {} }
            }
          });
          return { ...createdSeries, game: createdGame.id };
        };
        const place = async (
          index,
          team,
          amount,
          expectedProfit,
          isBoosted = false
        ) => {
          const {
            createBet: { createdBet }
          } = await run(index, {
            createBet: {
              $: { teamId: team.id, amount, isBoosted, expectedProfit },
              createdBet: { id: {} }
            }
          });
          return createdBet.id;
        };
        const limits = async (index, series) => {
          const result = await run(index, {
            series: {
              $: { id: series.id },
              bettingLimits: {
                remainingProfit: {},
                boostAvailable: {},
                maxStake: {},
                maxProfit: {},
                boostPercent: {},
                maxBoost: {}
              }
            }
          });
          return result.series.bettingLimits;
        };
        const settle = series =>
          run(0, {
            completeGame: {
              $: {
                id: series.game,
                winningTeamId: series.teams[0].id,
                losingTeamId: series.teams[1].id,
                winningTeamScore: 11,
                losingTeamScore: 7
              }
            }
          });
        const balance = async index =>
          (await tx('players').where({ id: ids[index] }).first()).credits;
        await verify({ tx, run, start, place, limits, settle, balance });
      });

    await check(
      'rejects invalid stakes, changed quotes, and duplicate tickets before debiting',
      async ({ start, place, limits, balance, tx }) => {
        const series = await start();
        const [team, opponent] = series.teams;
        const rules = await limits(4, series);
        assert.equal(rules.maxStake, 2500);
        assert.equal(rules.maxProfit, 5000);
        assert.equal(rules.maxBoost, 500);
        assert.equal(rules.boostPercent, 25);
        assert.equal(rules.remainingProfit, 20000);
        assert.equal(rules.boostAvailable, true);
        await assert.rejects(place(4, team, 0, 0), PublicError);
        await assert.rejects(place(4, team, 2501, 2501), /maximum stake/);
        await assert.rejects(place(4, team, 100, 101), /odds changed/);
        await assert.rejects(place(0, opponent, 100, 100), /against yourself/);
        assert.equal(await balance(4), 30000);
        assert.equal((await tx('bets')).length, 0);
        const id = await place(4, team, 2500, 3000, true);
        await assert.rejects(place(4, opponent, 100, 100), /already placed/);
        assert.equal(await balance(4), 27500);
        const bet = await tx('bets').where({ id }).first();
        assert.equal(bet.quotedProfit, 3000);
        assert.equal(bet.isBoosted, true);
        assert.equal(bet.isActive, true);
        const next = await start();
        assert.equal((await limits(4, next)).boostAvailable, false);
        assert.equal((await limits(4, next)).remainingProfit, 17000);
        await assert.rejects(
          place(4, next.teams[0], 100, 125, true),
          /weekly boost/
        );
        assert.equal(await balance(4), 27500);
        await tx('bets')
          .where({ id })
          .update({ createdAt: new Date(Date.now() - 8 * 86400000) });
        assert.equal((await limits(4, next)).boostAvailable, true);
        assert.equal((await limits(4, next)).remainingProfit, 17000);
      }
    );

    await check(
      'best-of odds reflect multiple games and pending profits reserve the season cap',
      async ({ tx, start, place, limits, balance }) => {
        await tx('players')
          .whereIn('id', ids.slice(2, 4))
          .update({ elo: 2000 });
        const single = await start();
        const three = await start(3);
        const five = await start(5);
        const p = single.teams[0].odds;
        assert.ok(p > 0 && p < 0.5);
        assert.ok(
          Math.abs(three.teams[0].odds - (3 * p ** 2 - 2 * p ** 3)) < 1e-9
        );
        assert.ok(
          Math.abs(
            five.teams[0].odds - (10 * p ** 3 - 15 * p ** 4 + 6 * p ** 5)
          ) < 1e-9
        );
        await assert.rejects(
          place(4, single.teams[0], 501, 5010),
          /maximum profit/
        );
        for (const series of [
          single,
          await start(),
          await start(),
          await start()
        ]) {
          await place(4, series.teams[0], 500, 5000);
        }
        const next = await start();
        assert.equal((await limits(4, next)).remainingProfit, 0);
        await assert.rejects(
          place(4, next.teams[0], 100, 1000),
          /seasonal profit/
        );
        assert.equal(await balance(4), 28000);
      }
    );

    await check(
      'locks bets after game one and pays only once the series is won',
      async ({ tx, start, place, run, settle, balance }) => {
        const series = await start(3);
        const id = await place(4, series.teams[0], 100, 100);
        await settle(series);
        assert.equal(await balance(4), 29900);
        assert.equal((await tx('bets').where({ id }).first()).isActive, true);
        await assert.rejects(run(4, { deleteBet: { $: { id } } }), /closed/);
        await assert.rejects(place(5, series.teams[0], 100, 100), /closed/);
        const second = await tx('games')
          .where({ seriesId: series.id })
          .whereNull('completedAt')
          .first();
        await settle({ ...series, game: second.id });
        assert.equal(await balance(4), 30100);
        assert.equal((await tx('bets').where({ id }).first()).isActive, false);
      }
    );

    await check(
      'settles quoted profits independently of later odds and the legacy pool',
      async ({ start, place, tx, settle, balance, limits }) => {
        const series = await start();
        const [winner, loser] = series.teams;
        const winId = await place(4, winner, 100, 125, true);
        const lossId = await place(5, loser, 1200, 1200);
        const participantId = await place(0, winner, 100, 100);
        for (const [index, team, amount] of [
          [6, winner, 100],
          [7, loser, 300]
        ]) {
          await tx('players')
            .where({ id: ids[index] })
            .decrement('credits', amount);
          await tx('bets').insert({
            id: createId(),
            playerId: ids[index],
            seriesTeamId: team.id,
            amount,
            payRate: 2,
            isActive: true,
            createdAt
          });
        }
        await tx('players')
          .whereIn('id', ids.slice(0, 2))
          .update({ elo: 1800 });
        await settle(series);
        assert.equal(await balance(4), 30125);
        assert.equal(await balance(5), 28800);
        assert.equal(await balance(6), 30300);
        assert.equal(await balance(7), 29700);
        assert.equal(await balance(0), 30160);
        assert.equal(
          (await tx('bets').where({ id: winId }).first()).paidOutAmount,
          225
        );
        assert.equal(
          (await tx('bets').where({ id: lossId }).first()).paidOutAmount,
          null
        );
        assert.equal(
          (await tx('bets').where({ id: participantId }).first()).paidOutAmount,
          200
        );
        assert.equal((await tx('bets').where({ isActive: true })).length, 0);
        const next = await start();
        assert.equal((await limits(4, next)).remainingProfit, 19875);
        assert.equal((await limits(5, next)).remainingProfit, 21200);
        await assert.rejects(settle(series), PublicError);
        assert.equal(await balance(4), 30125);
      }
    );

    await check(
      'voiding a ticket or canceling a game refunds the stake once',
      async ({ start, place, run, balance, limits }) => {
        const series = await start();
        const [team, opponent] = series.teams;
        const id = await place(4, team, 150, 150);
        await assert.rejects(run(5, { deleteBet: { $: { id } } }), PublicError);
        assert.equal(await balance(4), 29850);
        await run(4, { deleteBet: { $: { id } } });
        await assert.rejects(run(4, { deleteBet: { $: { id } } }), PublicError);
        assert.equal(await balance(4), 30000);
        await place(5, opponent, 100, 125, true);
        await place(6, team, 200, 200);
        const cancel = () => run(0, { deleteGame: { $: { id: series.game } } });
        await cancel();
        await assert.rejects(cancel(), PublicError);
        assert.equal(await balance(5), 30000);
        assert.equal(await balance(6), 30000);
        assert.equal((await limits(5, await start())).remainingProfit, 20000);
      }
    );
  }
);

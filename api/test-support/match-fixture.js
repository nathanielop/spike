import assert from 'node:assert/strict';
import test from 'node:test';

import { execute, validateQuery } from 'pave';

const { env } = process;

export default (name, verifyCases) =>
  test(
    name,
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
        SHARED_KEY: 'match-test-grants',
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
        'sharePrices',
        'fundPrices',
        'fundPortfolios',
        'fundHoldings',
        'fundOrders',
        'shareTrades',
        'marketTrader',
        'creditFlows',
        'creditSupply',
        'optionPositions',
        'grants',
        'bounties'
      ]) {
        await fixture.raw(
          'create temporary table ?? (like public.?? including defaults including indexes) on commit drop',
          [table, table]
        );
      }

      const { default: funds } = await import('#src/constants/funds.js');
      await fixture('fundPortfolios').insert(
        Object.keys(funds).map(symbol => ({ symbol }))
      );
      await fixture('marketTrader').insert({
        id: 1,
        nextReviewAt: new Date(0)
      });
      const { default: getMarketCutoff } = await import(
        '#src/functions/get-market-cutoff.js'
      );
      await fixture('creditSupply').insert({
        asOf: getMarketCutoff().toJSDate(),
        activePlayers: 8,
        perPlayer: 30000
      });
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
          ticker: 'PLR' + index,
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
            const player =
              index == null ? undefined : await load('players', ids[index]);
            return execute({
              type: 'root',
              schema,
              context: { load, player, shouldNotify: false },
              query: validateQuery({ query, schema, type: 'root' })
            });
          };
          const start = async (bestOf = 1, lineup = ids.slice(0, 4)) => {
            const {
              createSeriesAndGame: { createdSeries, createdGame }
            } = await run(0, {
              createSeriesAndGame: {
                $: {
                  bestOf,
                  players: lineup.map((id, i) => ({
                    id,
                    team: Math.floor(i / 2)
                  }))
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
          const settle = (series, losingTeamScore = 7) =>
            run(0, {
              completeGame: {
                $: {
                  id: series.game,
                  winningTeamId: series.teams[0].id,
                  losingTeamId: series.teams[1].id,
                  winningTeamScore: 11,
                  losingTeamScore
                }
              }
            });
          const balance = async index =>
            (await tx('players').where({ id: ids[index] }).first()).credits;
          await verify({
            tx,
            run,
            start,
            place,
            limits,
            settle,
            balance,
            mock: subtest.mock
          });
        });

      await verifyCases({
        check,
        ids,
        history,
        teams,
        createdAt,
        createId,
        createLoad,
        PublicError
      });
    }
  );

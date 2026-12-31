import assert from 'node:assert/strict';

import matchFixture from '#test-support/match-fixture.js';

matchFixture('points and parlays', async ({ check, ids }) => {
  const over = { game: 1, side: 'over', line: 17.5 };
  const under = { game: 2, side: 'under', line: 17.5 };
  const ticket = (
    teamId,
    pointProps,
    expectedProfit = 100,
    picksWinner = false
  ) => ({
    createBet: {
      $: { teamId, amount: 100, picksWinner, pointProps, expectedProfit },
      createdBet: {
        id: {},
        picksWinner: {},
        quotedProfit: {},
        pointProps: { game: {}, line: {}, side: {} }
      }
    }
  });

  await check(
    'rejects stale, duplicate, unguaranteed and participant picks before charging',
    async ({ run, start, tx, balance }) => {
      const { teams } = await start(3);
      const team = teams[0].id;
      await assert.rejects(run(4, ticket(team, [])), /at least one/);
      await assert.rejects(run(0, ticket(team, [over])), /spectators/);
      await assert.rejects(
        run(4, ticket(team, [{ ...over, line: 18.5 }])),
        /line changed/
      );
      await assert.rejects(
        run(4, ticket(team, [over, { ...over, side: 'under' }])),
        /one total/
      );
      for (const game of [0, 3]) {
        await assert.rejects(
          run(4, ticket(team, [{ ...over, game }])),
          /guaranteed game/
        );
      }
      await assert.rejects(
        run(4, ticket(team, [over, under], 100, true)),
        /odds changed/
      );
      assert.equal(await balance(4), 30000);
      assert.equal((await tx('bets')).length, 0);
    }
  );

  await check(
    'pays only tickets with every leg correct, including a stand-alone prop',
    async ({ tx, run, start, settle, balance }) => {
      const series = await start(3);
      const [a, b] = series.teams;
      const props = [over, under];
      const {
        createBet: { createdBet }
      } = await run(4, ticket(a.id, props, 700, true));
      assert.deepEqual(createdBet.pointProps, props);
      assert.equal(createdBet.quotedProfit, 700);
      await run(5, ticket(b.id, props, 700, true));
      await run(6, ticket(a.id, [over, { ...under, side: 'over' }], 700, true));
      await run(7, ticket(b.id, [over]));
      await assert.rejects(run(7, ticket(a.id, [under])), /already placed/);
      const {
        player: { bets }
      } = await run(7, {
        player: { $: { id: ids[7] }, bets: { picksWinner: {}, teamName: {} } }
      });
      assert.equal(bets[0].picksWinner, false);
      assert.match(bets[0].teamName, / vs /);
      await settle(series, 9);
      assert.equal(await balance(4), 29900);
      assert.equal(await balance(7), 29900);
      const next = await tx('games')
        .where({ seriesId: series.id })
        .whereNull('completedAt')
        .first();
      await settle({ ...series, game: next.id }, 0);
      assert.equal(await balance(4), 30700);
      assert.equal(await balance(5), 29900);
      assert.equal(await balance(6), 29900);
      assert.equal(await balance(7), 30100);
      assert.equal((await tx('bets').where({ isActive: true })).length, 0);
    }
  );

  await check(
    'refunds a whole parlay on cancellation after a scored game',
    async ({ run, start, tx, settle, balance }) => {
      const series = await start(5);
      await run(
        4,
        ticket(
          series.teams[0].id,
          [over, under, { ...over, game: 3 }],
          1500,
          true
        )
      );
      await settle(series);
      const { id } = await tx('games')
        .where({ seriesId: series.id })
        .whereNull('completedAt')
        .first();
      await run(0, { deleteGame: { $: { id } } });
      assert.equal(await balance(4), 30000);
      assert.equal((await tx('bets')).length, 0);
    }
  );

  await check(
    'lines prefer previous meetings, then games with either pair, then the club',
    async ({ run, start, settle }) => {
      const market = async lineup => {
        const { id } = await start(1, lineup);
        const { series } = await run(4, {
          series: {
            $: { id },
            pointMarket: { source: {}, sampleSize: {}, line: {}, overOdds: {} }
          }
        });
        return series.pointMarket;
      };
      assert.deepEqual(await market(), {
        source: 'default',
        line: 17.5,
        sampleSize: 0,
        overOdds: 0.5
      });
      for (const score of [5, 6, 5, 6, 8]) await settle(await start(), score);
      for (let i = 0; i < 5; i++) {
        await settle(await start(1, [ids[0], ids[1], ids[4], ids[5]]), 9);
      }
      const pairs = await market(ids.slice(0, 4).reverse());
      assert.deepEqual(pairs, {
        source: 'headToHead',
        line: 17.5,
        sampleSize: 5,
        overOdds: 3 / 9
      });
      const team = await market([ids[0], ids[1], ids[6], ids[7]]);
      assert.equal(team.source, 'teams');
      assert.equal(team.sampleSize, 10);
      assert.equal(team.line, 18.5);
      const club = await market([ids[0], ids[2], ids[1], ids[3]]);
      assert.equal(club.source, 'club');
      assert.equal(club.sampleSize, 10);
      assert.equal(club.line, 18.5);
    }
  );
});

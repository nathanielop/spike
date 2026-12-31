import assert from 'node:assert/strict';
import test from 'node:test';

import getGameRatings from '#src/functions/get-game-ratings.js';
import replaySharePrices from '#src/functions/replay-share-prices.js';
import matchFixture from '#test-support/match-fixture.js';

test('stocks move with the result and reward unexpected margins more than predictable wins', () => {
  const rate = (winnerElo, loserElo, margin, sharePrice = 100) =>
    getGameRatings({
      winners: [1, 2].map(id => ({ id, elo: winnerElo, sharePrice })),
      losers: [3, 4].map(id => ({ id, elo: loserElo, sharePrice })),
      margin
    }).map(r => r.snapshot.price);
  assert.deepEqual(rate(1000, 1000, 2), [106, 106, 94, 94]);
  assert.deepEqual(rate(2000, 1000, 2), [101, 101, 99, 99]);
  assert.deepEqual(rate(2000, 1000, 11), [106, 106, 94, 94]);
  assert.deepEqual(rate(1000, 2000, 11), [124, 124, 76, 76]);
  assert.deepEqual(rate(1000, 2000, 11, 8), [32, 32, 1, 1]);
});

matchFixture(
  'player market',
  async ({ check, ids, history, teams, createId }) => {
    const candles = {
      open: {},
      high: {},
      low: {},
      close: {},
      startedAt: {},
      games: {},
      isReconstructed: {},
      change: {},
      margin: {},
      expectedMargin: {}
    };
    const market = {
      credits: {},
      listings: {
        player: { id: {}, sharePrice: {} },
        inPlay: {},
        shares: {},
        history: candles
      },
      trades: { id: {}, shares: {}, price: {} }
    };
    const trade = (
      quantity,
      expectedPrice = 100,
      lastTradeId = null,
      action = 'buy'
    ) => ({
      tradeShares: {
        $: { playerId: ids[0], quantity, expectedPrice, lastTradeId, action }
      }
    });

    await check(
      'credits and shares are exchanged once, with quotes locked during play',
      async ({ start, run, settle, tx, balance }) => {
        await assert.rejects(run(4, trade(301)), /Not enough credits/);
        await assert.rejects(run(4, trade(1, 99)), /changed/);
        await assert.rejects(
          run(4, trade(1, 100, null, 'sell')),
          /Not enough shares/
        );
        await run(4, trade(3));
        assert.equal(await balance(4), 29700);
        await assert.rejects(run(4, trade(3)), /changed/);
        const {
          market: {
            trades: [{ id }]
          }
        } = await run(4, { market });
        const series = await start();
        await assert.rejects(run(4, trade(1, 100, id, 'sell')), /paused/);
        await assert.rejects(run(5, trade(1)), /paused/);
        const { market: other } = await run(5, { market });
        assert.equal(
          other.listings.find(l => l.player.id === ids[0]).inPlay,
          true
        );
        assert.equal(
          other.listings.find(l => l.player.id === ids[0]).shares,
          0
        );
        assert.deepEqual(other.trades, []);
        await settle(series, 0);
        await assert.rejects(settle(series, 0), /already been completed/);
        assert.equal((await tx('sharePrices')).length, 4);
        const { market: updated } = await run(4, { market });
        const listing = updated.listings.find(l => l.player.id === ids[0]);
        assert.equal(listing.inPlay, false);
        assert.equal(listing.shares, 3);
        assert.equal(listing.player.sharePrice, 115);
        assert.equal(listing.history[0].isReconstructed, false);
        assert.equal(listing.history[0].change, 15);
        assert.equal(listing.history[0].expectedMargin, 0);
        assert.equal(
          updated.listings.find(l => l.player.id === ids[2]).player.sharePrice,
          85
        );
        await assert.rejects(run(4, trade(3, 100, id, 'sell')), /changed/);
        await assert.rejects(
          run(4, trade(4, 115, id, 'sell')),
          /Not enough shares/
        );
        await tx('players').where({ id: ids[0] }).update({ isActive: false });
        await assert.rejects(run(4, trade(1, 115, id)), /unavailable/);
        await run(4, trade(3, 115, id, 'sell'));
        assert.equal(await balance(4), 30045);
        assert.equal(await balance(5), 30000);
        assert.deepEqual(
          await tx('shareTrades').orderBy('id').pluck('shares'),
          [3, -3]
        );
      }
    );

    await check(
      'replays past scores in order without touching player Elo or credits and groups prices in Chicago time',
      async ({ tx, run }) => {
        const dates = [
          '2026-06-01T17:00:00Z',
          '2026-06-02T04:59:00Z',
          '2026-06-02T05:00:00Z',
          '2026-07-13T20:00:00Z',
          '2024-10-10T18:00:00Z'
        ];
        for (const index of [3, 2, 1, 0, 4]) {
          const seriesId = history[index].id;
          const winningTeamId = teams[index * 2 + (index % 2)].id;
          const losingTeamId = teams[index * 2 + 1 - (index % 2)].id;
          const completedAt = new Date(dates[index]);
          await tx('series').where({ id: seriesId }).update({
            winningSeriesTeamId: winningTeamId,
            losingSeriesTeamId: losingTeamId,
            completedAt
          });
          await tx('games').insert({
            id: createId(),
            seriesId,
            createdAt: completedAt,
            completedAt,
            winningTeamId,
            losingTeamId,
            winningTeamScore: 11,
            losingTeamScore: 5
          });
        }
        const accounts = () =>
          tx('players').select('id', 'elo', 'credits', 'points').orderBy('id');
        const before = await accounts();
        await replaySharePrices(tx);
        assert.deepEqual(await accounts(), before);
        assert.equal((await tx('sharePrices')).length, 16);
        const prices = await tx('sharePrices')
          .where({ playerId: ids[0] })
          .orderBy('id');
        assert.equal(prices[0].previousPrice, 100);
        assert.equal(prices[0].price, 110);
        assert.equal(prices[1].previousPrice, 110);
        assert.ok(prices[1].price < 100);
        assert.ok(prices.every(p => p.isReconstructed));
        const historyFor = async (interval, offset = 0, size = 24) =>
          (
            await run(4, {
              player: {
                $: { id: ids[0] },
                shareHistory: { $: { interval, offset, size }, ...candles }
              }
            })
          ).player.shareHistory;
        const games = await historyFor('game');
        assert.equal(games.length, 4);
        assert.deepEqual(await historyFor('game', 2, 2), games.slice(0, 2));
        const days = await historyFor('day');
        assert.deepEqual(
          days.map(d => d.games),
          [2, 1, 1]
        );
        assert.equal(days[0].open, 100);
        assert.equal(days[0].high, 110);
        assert.equal(days[0].low, prices[1].price);
        assert.equal(days[0].close, prices[1].price);
        for (const interval of ['week', 'month']) {
          const history = await historyFor(interval);
          assert.deepEqual(
            history.map(d => d.games),
            [3, 1]
          );
          assert.equal(history.at(-1).close, prices.at(-1).price);
        }
        const {
          market: { listings }
        } = await run(4, { market });
        const player = listings.find(row => row.player.id === ids[0]);
        assert.equal(player.player.sharePrice, prices.at(-1).price);
        assert.deepEqual(player.history, days);
        const newcomer = listings.find(row => row.player.id === ids[7]);
        assert.equal(newcomer.player.sharePrice, 100);
        assert.deepEqual(newcomer.history, []);
      }
    );
  }
);

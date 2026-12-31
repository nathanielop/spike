import assert from 'node:assert/strict';
import test from 'node:test';

import shareDemandLevels from '#src/constants/share-demand-levels.js';
import getGameRatings from '#src/functions/get-game-ratings.js';
import getSharePremium from '#src/functions/get-share-premium.js';
import getShareTotal from '#src/functions/get-share-total.js';
import replaySharePrices from '#src/functions/replay-share-prices.js';
import matchFixture from '#test-support/match-fixture.js';
import getShareQuote from '../../www/src/functions/get-share-quote.js';

test('stocks move with the result and reward unexpected margins more than predictable wins', () => {
  const rate = (winnerElo, loserElo, margin, sharePrice = 100) =>
    getGameRatings({
      winners: [1, 2].map(id => ({ id, elo: winnerElo, sharePrice })),
      losers: [3, 4].map(id => ({ id, elo: loserElo, sharePrice })),
      margin
    }).map(r => r.snapshot.price);
  assert.deepEqual(rate(250, 250, 2), [110, 110, 90, 90]);
  assert.deepEqual(rate(1250, 250, 2), [106, 106, 98, 98]);
  assert.deepEqual(rate(1250, 250, 11), [114, 114, 90, 90]);
  assert.deepEqual(rate(250, 1250, 11), [124, 124, 80, 80]);
  assert.deepEqual(rate(250, 1250, 11, 8), [34, 34, 1, 1]);
});

test('repeated wins sustain a higher price for the stronger team despite occasional upsets', () => {
  const players = [0, 1, 2, 3].map(id => ({ id, elo: 250, sharePrice: 100 }));
  for (let i = 0; i < 120; i++) {
    const upset = i % 4 === 3;
    const ratings = getGameRatings({
      winners: upset ? players.slice(2) : players.slice(0, 2),
      losers: upset ? players.slice(0, 2) : players.slice(2),
      margin: 4
    });
    for (const { elo, snapshot } of ratings) {
      const player = players[snapshot.playerId];
      assert.equal(
        Math.sign(snapshot.price - player.sharePrice),
        Math.sign(snapshot.margin)
      );
      player.elo = elo;
      player.sharePrice = snapshot.price;
    }
  }
  assert.ok(players[0].elo > players[2].elo);
  assert.deepEqual(
    players.map(p => p.sharePrice),
    [166, 166, 74, 74]
  );
});

test('each demand step is reversible, capped, and costs the same in bulk or split trades', () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 2047, 2048, 1e8].map(getSharePremium),
    [0, 1, 2, 2, 3, 11, 12, 12]
  );
  for (const gamePrice of [1, 100, 377]) {
    for (const outstanding of [0, 1, 3, 11, 31, 1024, 2048, 100000]) {
      for (const quantity of [1, 2, 7, 29, 666, 3000]) {
        const total = getShareTotal(gamePrice, outstanding, quantity);
        assert.equal(
          total,
          getShareTotal(gamePrice, outstanding + quantity, -quantity)
        );
        const single = Array.from(
          { length: quantity },
          (_, i) => gamePrice + getSharePremium(outstanding + i + 1)
        );
        assert.equal(
          total,
          single.reduce((sum, price) => sum + price, 0)
        );
        for (const buying of [true, false]) {
          const quote = getShareQuote({
            listing: {
              gamePrice,
              outstanding: buying ? outstanding : outstanding + quantity,
              shares: quantity
            },
            demandLevels: shareDemandLevels,
            credits: total,
            quantity,
            buying
          });
          assert.equal(quote.maximum, quantity);
          assert.equal(quote.total, total);
          assert.equal(
            quote.price,
            gamePrice +
              getSharePremium(buying ? outstanding + quantity : outstanding)
          );
        }
      }
    }
  }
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
      trades: {},
      lastWasTrade: {},
      isReconstructed: {},
      change: {},
      margin: {},
      expectedMargin: {}
    };
    const market = {
      credits: {},
      demandLevels: {},
      listings: {
        player: { id: {}, sharePrice: {}, isActive: {} },
        isSelf: {},
        inPlay: {},
        gamePrice: {},
        holdingValue: {},
        outstanding: {},
        shares: {},
        history: candles
      },
      trades: { id: {}, shares: {}, price: {}, total: {}, isRepricingSale: {} },
      activity: { id: {}, shares: {}, price: {}, name: {}, total: {} }
    };
    const trade = (
      quantity,
      expectedPrice = 100,
      lastTradeId = null,
      action = 'buy',
      expectedTotal = getShareTotal(100, 0, quantity)
    ) => ({
      tradeShares: {
        $: {
          playerId: ids[0],
          quantity,
          expectedPrice,
          expectedTotal,
          lastTradeId,
          action
        }
      }
    });

    await check(
      'a player can buy and sell their own shares for the displayed price',
      async ({ run, tx, balance }) => {
        const {
          market: { listings }
        } = await run(0, { market });
        assert.deepEqual(
          listings.filter(l => l.isSelf).map(l => l.player.id),
          [ids[0]]
        );
        await run(0, trade(1));
        assert.equal(await balance(0), 29899);
        const { market: portfolio } = await run(0, { market });
        assert.equal(portfolio.listings.find(row => row.isSelf).shares, 1);
        await run(0, trade(1, 101, portfolio.trades[0].id, 'sell', 101));
        assert.equal(await balance(0), 30000);
        assert.equal((await tx('shareTrades')).length, 2);
        assert.equal((await tx('sharePrices')).length, 2);
      }
    );

    await check(
      'inactive players with no game history can be viewed but cannot be bought',
      async ({ run, tx }) => {
        await tx('players').where({ id: ids[0] }).update({ isActive: false });
        const {
          market: { listings }
        } = await run(4, { market });
        const row = listings.find(l => l.player.id === ids[0]);
        assert.equal(row.player.isActive, false);
        assert.deepEqual(row.history, []);
        await assert.rejects(run(4, trade(1)), /unavailable/);
      }
    );

    await check(
      'the live feed shows the last ten completed fills newest first across traders',
      async ({ run, tx }) => {
        const stock = { playerId: ids[0], price: 100 };
        const fills = await tx('shareTrades')
          .insert(
            Array.from({ length: 12 }, (_, i) => ({
              ...stock,
              ownerId: ids[4 + (i % 2)],
              shares: i % 4 < 2 ? 2 : -2,
              total: 200 + i
            }))
          )
          .returning('id');
        await tx('shareTrades').insert({
          ...stock,
          ownerId: ids[4],
          shares: -1,
          isRepricingSale: true
        });
        await assert.rejects(run(6, trade(301)), /Not enough credits/);
        const { market: result } = await run(6, { market });
        assert.deepEqual(result.trades, []);
        assert.deepEqual(
          result.activity.map(t => t.id),
          fills
            .slice(-10)
            .reverse()
            .map(t => t.id)
        );
        assert.equal(result.activity[0].shares, -2);
        assert.equal(result.activity[0].total, 211);
        assert.equal(result.activity[2].shares, 2);
      }
    );

    await check(
      'credits and shares are exchanged once, with quotes locked during play',
      async ({ start, run, settle, tx, balance }) => {
        await tx('players').update({ elo: 250 });
        await assert.rejects(run(4, trade(301)), /Not enough credits/);
        await assert.rejects(run(4, trade(1, 99)), /changed/);
        await assert.rejects(
          run(4, trade(1, 100, null, 'sell')),
          /Not enough shares/
        );
        await run(4, trade(3));
        assert.equal(await balance(4), 29695);
        await assert.rejects(run(4, trade(3)), /changed/);
        const {
          market: {
            trades: [{ id }]
          }
        } = await run(4, { market });
        const series = await start();
        await assert.rejects(run(4, trade(1, 102, id, 'sell')), /paused/);
        await assert.rejects(run(5, trade(1, 102)), /paused/);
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
        assert.deepEqual(other.demandLevels, shareDemandLevels);
        assert.deepEqual(other.activity, [
          { id, shares: 3, price: 102, total: 305, name: 'Player 0' }
        ]);
        await settle(series, 0);
        await assert.rejects(settle(series, 0), /already been completed/);
        assert.equal((await tx('sharePrices')).length, 5);
        const { market: updated } = await run(4, { market });
        const listing = updated.listings.find(l => l.player.id === ids[0]);
        assert.equal(listing.inPlay, false);
        assert.equal(listing.shares, 3);
        assert.equal(listing.player.sharePrice, 119);
        assert.equal(listing.gamePrice, 117);
        assert.equal(listing.holdingValue, 356);
        assert.equal(listing.outstanding, 3);
        assert.equal(listing.history[0].trades, 1);
        assert.equal(listing.history[0].games, 1);
        assert.equal(listing.history[0].lastWasTrade, false);
        assert.equal(listing.history[0].isReconstructed, false);
        assert.equal(listing.history[0].change, 17);
        assert.equal(listing.history[0].expectedMargin, 0);
        assert.equal(
          updated.listings.find(l => l.player.id === ids[2]).player.sharePrice,
          83
        );
        await assert.rejects(run(4, trade(3, 100, id, 'sell')), /changed/);
        await assert.rejects(
          run(4, trade(4, 119, id, 'sell')),
          /Not enough shares/
        );
        await tx('players').where({ id: ids[0] }).update({ isActive: false });
        await assert.rejects(run(4, trade(1, 119, id)), /unavailable/);
        await run(4, trade(3, 119, id, 'sell', 356));
        assert.equal(await balance(4), 30051);
        assert.equal(await balance(5), 30000);
        assert.deepEqual(
          await tx('shareTrades').orderBy('id').pluck('shares'),
          [3, -3]
        );
        const {
          player: { shareHistory }
        } = await run(4, {
          player: {
            $: { id: ids[0] },
            shareHistory: { $: { interval: 'game' }, ...candles }
          }
        });
        assert.equal(shareHistory.length, 1);
        assert.equal(shareHistory[0].trades, 0);
        assert.equal(shareHistory[0].close, 119);
        const {
          market: { listings, activity }
        } = await run(4, { market });
        const current = listings.find(l => l.player.id === ids[0]);
        assert.equal(activity[0].shares, -3);
        assert.equal(current.player.sharePrice, 117);
        assert.equal(current.history[0].trades, 2);
        assert.equal(current.history[0].lastWasTrade, true);
        assert.equal(current.history[0].open, 100);
        assert.equal(current.history[0].high, 119);
        assert.equal(current.history[0].close, 117);
      }
    );

    await check(
      'same displayed price can have a different next fill and requires a new quote',
      async ({ run, balance }) => {
        await run(4, trade(2));
        const { market: first } = await run(5, { market });
        const row = first.listings.find(l => l.player.id === ids[0]);
        assert.equal(row.player.sharePrice, 102);
        assert.equal(row.outstanding, 2);
        const pending = trade(1, 102, null, 'buy', 102);
        await run(6, pending);
        await assert.rejects(run(5, pending), /Demand changed/);
        assert.equal(await balance(5), 30000);
        await run(5, trade(1, 102, null, 'buy', 103));
        const { market: latest } = await run(5, { market });
        assert.equal(latest.trades.length, 1);
        assert.equal(latest.activity.length, 3);
        assert.equal(
          latest.listings.find(l => l.player.id === ids[0]).player.sharePrice,
          103
        );
        assert.equal(await balance(5), 29897);
        const {
          market: { trades }
        } = await run(4, { market });
        await run(4, trade(2, 103, trades[0].id, 'sell', 205));
        assert.equal(await balance(4), 30002);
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
        assert.equal(prices[0].price, 113);
        assert.equal(prices[1].previousPrice, 113);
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
        assert.equal(days[0].high, 113);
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

import assert from 'node:assert/strict';
import test from 'node:test';

import getGamePrice from '#src/functions/get-game-price.js';
import getHouseOrder from '#src/functions/get-house-order.js';
import getSharePremium from '#src/functions/get-share-premium.js';
import nextMarketReview from '#src/functions/next-market-review.js';
import reviewMarket from '#src/functions/review-market.js';
import matchFixture from '#test-support/match-fixture.js';

test('confidence increases order size and price impact up to 100 shares and 10 credits', () => {
  const normal = {
    elo: 250,
    sharePrice: 105,
    sharesOutstanding: 50,
    houseShares: 50,
    housePremium: 5
  };
  assert.equal(getHouseOrder(normal, [], 0.5), null);
  const small = getHouseOrder({ ...normal, sharePrice: 100 }, [], 0.5);
  const large = getHouseOrder({ ...normal, elo: 600 }, [], 0.5);
  assert.ok(small.shares > 1 && small.shares < large.shares);
  assert.ok(large.move > small.move);
  assert.ok(getHouseOrder({ ...normal, sharePrice: 130 }, [], 0.5).shares < 0);
  const strong = Array(6).fill({ margin: 9, expectedMargin: -2 });
  assert.ok(getHouseOrder(normal, strong, 0.5).shares > small.shares);
  assert.deepEqual(
    getHouseOrder(
      { elo: 1000, sharePrice: 100, houseShares: 0, housePremium: 0 },
      [],
      1
    ),
    { shares: 100, move: 10 }
  );
});

test('orders respect remaining inventory, price limits and legacy one-share positions', () => {
  for (const base of [1, 10, 26, 55, 100, 500]) {
    const limit = Math.min(10, Math.ceil(base / 10));
    for (let held = 0; held <= 100; held++) {
      for (
        let premium = Math.min(1, held);
        premium <= Math.min(held, 10);
        premium++
      ) {
        for (const outlook of [0, 0.5, 1]) {
          const player = {
            elo: 250,
            houseShares: held,
            housePremium: premium,
            sharesOutstanding: held,
            sharePrice: base + premium
          };
          const order = getHouseOrder(player, [], outlook);
          if (!order) {
            assert.ok(premium <= limit);
            continue;
          }
          const { shares, move } = order;
          assert.ok(
            Number.isInteger(shares) &&
              Number.isInteger(move) &&
              shares * move > 0
          );
          assert.ok(held + shares >= 0 && held + shares <= 100);
          assert.ok(premium + move >= 0 && premium + move <= limit);
          assert.ok(premium + move <= held + shares);
          assert.equal(held + shares === 0, premium + move === 0);
        }
      }
    }
  }
});

test('one randomized market clock trades across the roster at about one fill every two minutes', () => {
  let seed = 408;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const roster = Array.from({ length: 50 }, () => {
    const demand = Math.floor(random() * 100);
    const base = 100 + Math.floor(100 * random());
    return {
      base,
      elo: 250 + Math.floor(random() * 600),
      sharePrice: base + getSharePremium(demand),
      houseShares: 0,
      housePremium: 0,
      sharesOutstanding: demand,
      last: -86400000,
      days: new Set()
    };
  });
  const intervals = new Set();
  const buys = [];
  let count = 0;
  for (let t = 0; t < 86400000 * 14; ) {
    const candidates = roster
      .filter(p => t - p.last > 300000)
      .map(player => ({ player, rank: player.last + random() * 1800000 }))
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 12);
    let filled = false;
    for (const { player } of candidates) {
      const order = getHouseOrder(player, [], random());
      if (!order) continue;
      const { shares, move } = order;
      if (shares > 0) buys.push(shares);
      player.housePremium += move;
      player.houseShares += shares;
      player.sharesOutstanding += shares;
      player.sharePrice += move;
      player.last = t;
      player.days.add(Math.floor(t / 86400000));
      assert.equal(getGamePrice(player), player.base);
      assert.ok(player.houseShares >= 0 && player.houseShares <= 100);
      assert.ok(player.housePremium >= 0 && player.housePremium <= 10);
      count++;
      filled = true;
      break;
    }
    const next = nextMarketReview(new Date(t), filled, random);
    if (filled) intervals.add(next - t);
    t = next.getTime();
  }
  const average = buys.reduce((sum, n) => sum + n, 0) / buys.length;
  assert.ok(average > 9 && average < 11);
  assert.ok(Math.max(...buys) > 50);
  assert.ok(buys.filter(n => n === 1).length < buys.length * 0.01);
  assert.ok(intervals.size > 1000);
  assert.ok(count > 14 * 480 && count < 14 * 720);
  assert.ok(roster.every(p => p.days.size === 14));
});

matchFixture('house market trader', async ({ check, ids }) => {
  const force = async (tx, index) => {
    await tx('marketTrader').update({ nextReviewAt: new Date(0) });
    await tx('players').update({ lastHouseTrade: new Date() });
    await tx('players')
      .where({ id: ids[index] })
      .update({ lastHouseTrade: null });
  };
  await check(
    'real fills notify the feed and move share prices without affecting game or option prices or user balances',
    async ({ run, tx, balance }) => {
      const playerId = ids[0];
      const get = async () =>
        run(4, {
          market: {
            activity: { isHouse: {}, shares: {}, total: {} },
            trades: { id: {} },
            listings: {
              player: { id: {}, sharePrice: {} },
              houseShares: {},
              housePremium: {},
              outstanding: {},
              gamePrice: {},
              holdingValue: {},
              history: { trades: {}, lastWasTrade: {} }
            },
            performance: { change: {}, rate: {} }
          },
          optionMarket: { $: { playerId }, sharePrice: {}, priceId: {}, iv: {} }
        });
      await run(4, {
        tradeShares: {
          $: {
            playerId,
            quantity: 1,
            action: 'buy',
            expectedPrice: 100,
            expectedTotal: 101,
            lastTradeId: null
          }
        }
      });
      await tx('shareTrades').update({
        createdAt: new Date(Date.now() - 8 * 86400000)
      });
      const before = await get();
      await force(tx, 0);
      const next = await reviewMarket(tx, () => 1);
      assert.ok(next - Date.now() > 190000 && next - Date.now() <= 196000);
      const { market, optionMarket } = await get();
      const listing = market.listings.find(row => row.player.id === playerId);
      assert.deepEqual(optionMarket, before.optionMarket);
      assert.equal(listing.player.sharePrice, 111);
      assert.equal(listing.gamePrice, 100);
      assert.equal(listing.holdingValue, 111);
      assert.equal(listing.houseShares, 100);
      assert.equal(listing.housePremium, 10);
      const player = await tx('players').where({ id: playerId }).first();
      assert.equal(player.sharesOutstanding, 101);
      assert.equal(listing.outstanding, 1);
      assert.equal(listing.history[0].trades, 2);
      assert.equal(listing.history[0].lastWasTrade, true);
      assert.equal(market.trades.length, 1);
      assert.equal(market.activity[0].isHouse, true);
      assert.equal(market.activity[0].shares, 100);
      assert.equal(market.activity[0].total, 11100);
      assert.ok(
        market.performance.every(p => p.change === 10 && p.rate === 10 / 101)
      );
      assert.equal(await balance(0), 30000);
      assert.equal(await balance(4), 29899);
      await reviewMarket(tx, () => 0.3);
      assert.equal(
        (await tx('shareTrades').where({ isHouse: true })).length,
        1
      );
      await tx('players').where({ id: playerId }).update({ elo: 0 });
      await force(tx, 0);
      await reviewMarket(tx, () => 0);
      const after = await get();
      assert.deepEqual(after.optionMarket, optionMarket);
      assert.equal(after.market.activity[0].shares, -100);
      assert.equal(after.market.activity[0].total, 11100);
      assert.deepEqual(
        after.market.listings,
        before.market.listings.map(row =>
          row.player.id === playerId
            ? { ...row, history: [{ trades: 3, lastWasTrade: true }] }
            : row
        )
      );
      assert.ok(after.market.performance.every(p => p.change === 0));
    }
  );
  await check(
    'inactive and live players are skipped and a second worker does not repeat a fill',
    async ({ start, tx, settle }) => {
      await force(tx, 7);
      await tx('players').where({ id: ids[7] }).update({ isActive: false });
      await reviewMarket(tx);
      assert.deepEqual(await tx('shareTrades'), []);
      const series = await start();
      await force(tx, 0);
      const when = await reviewMarket(tx, () => 0.5);
      assert.ok(when - Date.now() <= 61000 && when - Date.now() > 55000);
      assert.deepEqual(await tx('shareTrades'), []);
      await settle(series);
      await force(tx, 0);
      await reviewMarket(tx, () => 0.9);
      await tx('players')
        .where({ id: ids[2] })
        .update({ lastHouseTrade: null });
      await reviewMarket(tx);
      assert.equal(
        (await tx('shareTrades').where({ isHouse: true })).length,
        1
      );
    }
  );
});

import assert from 'node:assert/strict';
import test from 'node:test';

import { DateTime } from 'luxon';

import getCreditSupply from '#src/functions/get-credit-supply.js';
import getHouseOrder from '#src/functions/get-house-order.js';
import getMarketCutoff from '#src/functions/get-market-cutoff.js';
import getNextCreditSupply from '#src/functions/get-next-credit-supply.js';
import getRatingTarget from '#src/functions/get-rating-target.js';
import getSharePrice from '#src/functions/get-share-price.js';
import rebalanceFunds from '#src/functions/rebalance-funds.js';
import reviewMarket from '#src/functions/review-market.js';
import settleCreditSupply from '#src/functions/settle-credit-supply.js';
import daily from '#src/work-types/rebalance-funds.js';
import matchFixture from '#test-support/match-fixture.js';

const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`);

test('credit growth moves the valuation target over thirty days, with a 1% cap and no recurring gain once the flow rolls off', () => {
  for (const [net, expected] of [
    [8000, 100.8],
    [25000, 101],
    [-5000, 100],
    [0, 100]
  ]) {
    const history = [
      { perPlayer: 10000, level: 100, reserveCents: 0, reserveShares: 0 }
    ];
    for (let day = 1; day <= 31; day++) {
      const entry = getNextCreditSupply(history, {
        net: day === 1 ? net : 0,
        issued: 0,
        activePlayers: day === 1 ? 10 : 20
      });
      if (day === 1) near(entry.level, 100 * (expected / 100) ** (1 / 30));
      if (day === 30) near(entry.level, expected);
      if (day === 31) {
        near(entry.level, expected);
        near(entry.growth, 0);
      }
      history.unshift(entry);
      if (history.length > 30) history.pop();
    }
  }
});

test('the same credit index feeds game prices and automated valuations without reversing wins and losses', () => {
  assert.equal(getRatingTarget(250), 100);
  near(getRatingTarget(550, 110), 165);
  const win = { price: 100, elo: 250, won: true, eloChange: 60 };
  assert.equal(getSharePrice(win), 110);
  assert.equal(getSharePrice({ ...win, creditIndex: 110 }), 111);
  assert.equal(
    getSharePrice({ ...win, creditIndex: 250, won: false, eloChange: -12 }),
    99
  );
  const neutral = {
    elo: 250,
    sharePrice: 105,
    sharesOutstanding: 5,
    houseShares: 5
  };
  assert.equal(getHouseOrder(neutral, [], 0.5), null);
  assert.ok(getHouseOrder(neutral, [], 0.5, 110).shares > 1);
});

test('the Chicago session always changes at 4 am, including both daylight saving transitions', () => {
  for (const [day, hours] of [
    ['2026-03-08', 23],
    ['2026-11-01', 25]
  ]) {
    const opening = DateTime.fromISO(day + 'T04:00', {
      zone: 'America/Chicago'
    });
    const before = getMarketCutoff(opening.minus({ milliseconds: 1 }));
    assert.equal(before.hour, 4);
    assert.equal(getMarketCutoff(opening).toMillis(), opening.toMillis());
    assert.equal(opening.diff(before, 'hours').hours, hours);
  }
});

matchFixture(
  'credit supply and TOTAL reserve',
  async ({ check, ids, createLoad, createId }) => {
    const work = tx => daily({ load: createLoad({ tx }) });
    const latest = tx => tx('creditSupply').orderBy('asOf', 'desc').first();
    const age = async (tx, days) => {
      const cutoff = getMarketCutoff();
      await tx('creditSupply').update({
        asOf: cutoff.minus({ days }).toJSDate()
      });
      return cutoff;
    };
    const flow = (tx, source, amount, asOf) =>
      tx('creditFlows').insert({
        source,
        amount,
        createdAt: asOf.minus({ minutes: 1 }).toJSDate()
      });

    await check(
      'scoring and the house both read the current supply index, without changing Elo or the option spot on a trade',
      async ({ tx, start, run, settle }) => {
        await tx('players').update({ elo: 250, lastHouseTrade: new Date() });
        await tx('players').where({ id: ids[7] }).update({
          sharePrice: 105,
          houseShares: 5,
          housePremium: 5,
          sharesOutstanding: 5,
          lastHouseTrade: null
        });
        await tx('creditSupply').update({ level: 110 });
        await reviewMarket(tx, () => 0.5);
        const trader = await tx('players').where({ id: ids[7] }).first();
        assert.ok(trader.houseShares > 6);
        assert.equal(trader.housePremium, 6);
        assert.equal(trader.sharePrice, 106);
        const { optionMarket } = await run(4, {
          optionMarket: { $: { playerId: ids[7] }, sharePrice: {} }
        });
        assert.equal(optionMarket.sharePrice, 100);
        await settle(await start(), 7);
        const winner = await tx('players').where({ id: ids[0] }).first();
        const loser = await tx('players').where({ id: ids[2] }).first();
        assert.equal(winner.elo, 317);
        assert.equal(loser.elo, 183);
        assert.equal(winner.sharePrice, 112);
        assert.equal(loser.sharePrice, 90);
      }
    );

    await check(
      'season rewards are included once when the season rolls',
      async ({ tx }) => {
        const { default: roll } = await import(
          '#src/work-types/roll-season.js'
        );
        for (const table of ['items', 'itemPurchases']) {
          await tx.raw(
            'create temporary table ?? (like public.?? including defaults including indexes) on commit drop',
            [table, table]
          );
        }
        await tx('seasons').update({ endsAt: new Date(Date.now() - 1000) });
        await roll({ load: createLoad({ tx }) });
        await roll({ load: createLoad({ tx }) });
        assert.deepEqual(await tx('creditFlows').select('source', 'amount'), [
          { source: 'season', amount: 4000 }
        ]);
      }
    );

    await check(
      'no active basket keeps reserve money intact until a later rebalance, with no demand feedback',
      async ({ tx }) => {
        const cutoff = await age(tx, 1);
        await tx('players').update({ isActive: false });
        await flow(tx, 'daily', 6000, cutoff);
        await work(tx);
        const paused = await latest(tx);
        assert.equal(paused.activePlayers, 0);
        assert.equal(paused.level, 100);
        assert.equal(paused.reserveCents, 12000);
        assert.equal(paused.reserveShares, 0);
        assert.deepEqual(await tx('shareTrades'), []);
        await tx('players').update({ isActive: true });
        await rebalanceFunds(tx);
        await settleCreditSupply(tx, cutoff.plus({ days: 1 }));
        const funded = await latest(tx);
        assert.equal(funded.reserveCents, 1200);
        assert.equal(funded.reserveShares, 1);
        assert.equal(funded.issued, 0);
        assert.equal(funded.level, 100);
      }
    );

    await check(
      'a paid game, daily spin and net bet settlement each enter the ledger once, without returning stake or bounty transfers',
      async ({ tx, start, run, settle, place, balance }) => {
        const { claimDailyReward: amount } = await run(4, {
          claimDailyReward: {}
        });
        assert.equal(await balance(4), 30000 + amount);
        await assert.rejects(run(4, { claimDailyReward: {} }), /already/);
        const series = await start();
        await place(4, series.teams[0], 100, 100);
        await place(5, series.teams[1], 40, 40);
        await tx('bounties').insert({
          id: createId(),
          placedByPlayerId: ids[7],
          placedOnPlayerId: ids[2],
          amount: 1000,
          isClaimed: false,
          createdAt: new Date()
        });
        assert.equal((await tx('creditFlows')).length, 1);
        await settle(series);
        await assert.rejects(settle(series), /already/);
        assert.equal(await balance(0), 30560);
        assert.deepEqual(
          await tx('creditFlows').orderBy('id').select('source', 'amount'),
          [
            { source: 'daily', amount },
            { source: 'bets', amount: 60 },
            { source: 'match', amount: 220 }
          ]
        );
      }
    );

    await check(
      'fund purchases, options, refunds and player trades create no supply',
      async ({ tx, start, run, place }) => {
        await rebalanceFunds(tx);
        const series = await start();
        await place(4, series.teams[0], 100, 100);
        await run(0, { deleteGame: { $: { id: series.game } } });
        const { market } = await run(4, {
          market: { funds: { symbol: {}, priceId: {} } }
        });
        const { priceId } = market.funds.find(row => row.symbol === 'TOTAL');
        await run(4, {
          tradeShares: {
            $: {
              fundSymbol: 'TOTAL',
              priceId,
              action: 'buy',
              quantity: 1,
              expectedPrice: 100,
              expectedTotal: 108,
              lastTradeId: null
            }
          }
        });
        const { id } = await tx('shareTrades').first();
        await run(4, {
          tradeShares: {
            $: {
              playerId: ids[0],
              action: 'buy',
              quantity: 1,
              expectedPrice: 101,
              expectedTotal: 102,
              lastTradeId: id
            }
          }
        });
        const { optionMarket } = await run(4, {
          optionMarket: {
            $: { playerId: ids[0], games: 3 },
            priceId: {},
            lastOptionId: {},
            quotes: { kind: {}, strike: {}, ask: {} }
          }
        });
        const quote = optionMarket.quotes.find(
          q => q.kind === 'call' && q.strike === 100
        );
        await run(4, {
          openOption: {
            $: {
              playerId: ids[0],
              kind: 'call',
              strike: 100,
              quantity: 1,
              expectedAsk: quote.ask,
              games: 3,
              priceId: optionMarket.priceId,
              lastOptionId: optionMarket.lastOptionId
            }
          }
        });
        assert.deepEqual(await tx('creditFlows'), []);
      }
    );

    await check(
      'reserve uses full basket cost, carries sub-credit amounts, and publishes only real TOTAL fills',
      async ({ tx, run, balance }) => {
        const cutoff = await age(tx, 1);
        await flow(tx, 'daily', 5000, cutoff);
        await flow(tx, 'casino', 500, cutoff);
        await flow(tx, 'store', -1000, cutoff);
        await flow(tx, 'bets', -500, cutoff);
        await work(tx);
        const first = await latest(tx);
        assert.equal(first.issued, 5000);
        assert.equal(first.net, 4000);
        near(first.growth, 4000 / 240000);
        assert.equal(first.reserveCents, 10000);
        assert.equal(first.reserveShares, 0);
        assert.deepEqual(await tx('shareTrades'), []);
        const next = cutoff.plus({ days: 1 });
        await flow(tx, 'match', 407, next);
        await settleCreditSupply(tx, next);
        const second = await latest(tx);
        const [trade] = await tx('shareTrades');
        assert.equal(second.reserveCents, 14);
        assert.equal(second.reserveShares, 1);
        assert.equal(second.tradeId, trade.id);
        assert.equal(trade.ownerId, null);
        assert.equal(trade.fundSymbol, 'TOTAL');
        assert.equal(trade.total, 108);
        assert.equal(trade.isHouse, true);
        const { market } = await run(4, {
          market: {
            creditSupply: {
              level: {},
              growth: {},
              reserveCredits: {},
              reserveShares: {},
              history: { close: {} }
            },
            listings: {
              gamePrice: {},
              player: { sharePrice: {} },
              houseShares: {}
            },
            funds: {
              symbol: {},
              shares: {},
              supply: {},
              members: { heldMicros: {} }
            },
            activity: { ticker: {}, shares: {}, total: {}, isHouse: {} },
            trades: { id: {} },
            performance: { days: {} }
          }
        });
        assert.deepEqual(market.activity, [
          { ticker: 'TOTAL', shares: 1, total: 108, isHouse: true }
        ]);
        assert.equal(market.creditSupply.reserveCredits, 0.14);
        assert.equal(market.creditSupply.reserveShares, 1);
        assert.equal(market.creditSupply.history.length, 2);
        assert.deepEqual(market.trades, []);
        assert.deepEqual(market.performance, []);
        assert.ok(
          market.listings.every(
            p =>
              p.gamePrice === 100 &&
              p.player.sharePrice === 101 &&
              p.houseShares === 0
          )
        );
        const total = market.funds.find(f => f.symbol === 'TOTAL');
        assert.equal(total.supply, 1);
        assert.equal(total.shares, 0);
        assert.ok(total.members.every(m => m.heldMicros === 125000));
        await settleCreditSupply(tx, next);
        assert.equal((await tx('fundOrders')).length, 8);
        const thirdDay = next.plus({ days: 1 });
        await flow(tx, 'season', 10003, thirdDay);
        await settleCreditSupply(tx, thirdDay);
        const third = await latest(tx);
        assert.equal(third.reserveCents, 20);
        assert.equal(third.reserveShares, 3);
        assert.equal(
          (await tx('shareTrades').where({ id: third.tradeId }).first()).total,
          200
        );
        assert.equal(await balance(4), 30000);
        assert.equal((await tx('creditFlows')).length, 6);
      }
    );

    await check(
      'the daily job defers during matches, then retries once with the original budget',
      async ({ tx, start, run }) => {
        const cutoff = await age(tx, 1);
        await flow(tx, 'daily', 10801, cutoff);
        const series = await start();
        const retry = await work(tx);
        assert.ok(retry - Date.now() <= 300000);
        assert.equal((await tx('creditFlows').first()).settledAt, null);
        assert.deepEqual(await tx('shareTrades'), []);
        await run(0, { deleteGame: { $: { id: series.game } } });
        await work(tx);
        await work(tx);
        const state = await latest(tx);
        assert.equal(state.reserveShares, 2);
        assert.equal(state.reserveCents, 802);
        assert.equal((await tx('shareTrades')).length, 1);
        assert.equal((await tx('creditSupply')).length, 2);
      }
    );

    await check(
      'failed purchases roll back credit settlement and all player orders',
      async ({ tx }) => {
        const cutoff = await age(tx, 1);
        await flow(tx, 'daily', 6000, cutoff);
        await tx.raw(
          'alter table pg_temp."creditSupply" add constraint retry_test check ("reserveShares"=0)'
        );
        await assert.rejects(tx.transaction(work), /retry_test/);
        assert.equal((await tx('creditFlows').first()).settledAt, null);
        assert.deepEqual(await tx('shareTrades'), []);
        assert.deepEqual(await tx('fundOrders'), []);
        assert.ok((await tx('players')).every(p => p.sharePrice === 100));
        await tx.raw(
          'alter table pg_temp."creditSupply" drop constraint retry_test'
        );
        await work(tx);
        assert.equal((await latest(tx)).reserveShares, 1);
      }
    );

    await check(
      'missed sessions are replayed in order, with a single fund fill and exact cutoff boundaries',
      async ({ tx }) => {
        const cutoff = await age(tx, 32);
        await flow(tx, 'match', 19200, cutoff.minus({ days: 31 }));
        await tx('creditFlows').insert({
          source: 'daily',
          amount: 100,
          createdAt: cutoff.toJSDate()
        });
        await work(tx);
        const rows = await tx('creditSupply').orderBy('asOf');
        assert.equal(rows.length, 33);
        near(rows.at(-1).level, 100.8);
        assert.equal(rows.at(-1).growth, 0);
        assert.equal((await tx('shareTrades')).length, 1);
        assert.equal(
          (await tx('creditFlows').whereNull('settledAt')).length,
          1
        );
        assert.equal((await getCreditSupply(tx)).history.length, 30);
        await flow(tx, 'season', 200, cutoff);
        await settleCreditSupply(tx, cutoff.plus({ days: 1 }));
        assert.equal((await latest(tx)).issued, 300);
        assert.deepEqual(await tx('creditFlows').whereNull('settledAt'), []);
      }
    );
  }
);

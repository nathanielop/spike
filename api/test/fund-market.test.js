import assert from 'node:assert/strict';

import rebalanceFunds from '#src/functions/rebalance-funds.js';
import replayFundPrices from '#src/functions/replay-fund-prices.js';
import reviewMarket from '#src/functions/review-market.js';
import daily from '#src/work-types/rebalance-funds.js';
import matchFixture from '#test-support/match-fixture.js';
import getShareQuote from '../../www/src/functions/get-share-quote.js';

const marketQuery = {
  credits: {},
  demandLevels: {},
  trades: { id: {} },
  performance: { days: {}, change: {}, rate: {} },
  listings: {
    ticker: {},
    player: { id: {}, sharePrice: {} },
    gamePrice: {},
    outstanding: {},
    shares: {},
    holdingValue: {},
    houseShares: {},
    housePremium: {}
  },
  funds: {
    name: {},
    symbol: {},
    issuer: {},
    leverage: {},
    sharePrice: {},
    priceId: {},
    supply: {},
    isActive: {},
    shares: {},
    holdingValue: {},
    inPlay: {},
    cashWeight: {},
    members: {
      playerId: {},
      name: {},
      weight: {},
      currentWeight: {},
      heldMicros: {},
      microsPerShare: {},
      pooledMicros: {},
      outstanding: {},
      houseShares: {},
      housePremium: {}
    }
  }
};
const market = async (run, i = 4) =>
  (await run(i, { market: marketQuery })).market;
const fund = (data, symbol) => data.funds.find(row => row.symbol === symbol);
const order = (data, symbol, quantity, buying = true) => {
  const listing = fund(data, symbol);
  const { total } = getShareQuote({
    listing,
    quantity,
    buying,
    credits: data.credits,
    demandLevels: data.demandLevels
  });
  return {
    tradeShares: {
      $: {
        fundSymbol: symbol,
        action: buying ? 'buy' : 'sell',
        quantity,
        expectedPrice: listing.sharePrice,
        priceId: listing.priceId,
        expectedTotal: total,
        lastTradeId: data.trades[0]?.id ?? null
      }
    }
  };
};

matchFixture('fund market', async ({ check, ids, createLoad, createId }) => {
  await check(
    'one ETF share buys fractional positions, increases demand and unwinds at the matching quote',
    async ({ run, tx, balance }) => {
      await rebalanceFunds(tx);
      const before = await market(run);
      assert.equal(before.funds.length, 10);
      assert.equal(fund(before, 'TOTAL').members.length, 8);
      assert.equal(fund(before, 'TOTX').leverage, 2);
      assert.deepEqual(before.performance, []);
      assert.deepEqual(await tx('fundOrders'), []);
      const buy = order(before, 'TOTAL', 1);
      assert.equal(buy.tradeShares.$.expectedTotal, 108);
      await run(4, buy);
      await assert.rejects(run(4, buy), /changed/);
      const held = await market(run);
      assert.equal(held.credits, 29892);
      const total = fund(held, 'TOTAL');
      assert.equal(total.supply, 1);
      assert.equal(total.holdingValue, 108);
      assert.ok(
        total.members.every(
          p =>
            p.weight === 0.125 &&
            p.currentWeight === 0.125 &&
            p.heldMicros === 125000 &&
            p.pooledMicros === 125000
        )
      );
      assert.ok(
        held.listings.every(
          row =>
            row.player.sharePrice === 101 &&
            row.gamePrice === 100 &&
            !row.shares
        )
      );
      assert.ok(
        held.performance.every(row => row.change === 0 && row.rate === 0)
      );
      assert.equal((await tx('fundOrders')).length, 8);
      assert.equal(
        (await tx('sharePrices').whereNotNull('fundOrderId')).length,
        8
      );
      await run(4, order(held, 'TOTAL', 1, false));
      assert.equal(await balance(4), 30000);
      assert.ok(
        (await tx('players')).every(
          p => p.sharePrice === 100 && !p.sharesOutstanding
        )
      );
      const cleared = await market(run);
      assert.equal(fund(cleared, 'TOTAL').supply, 0);
      assert.deepEqual(cleared.performance, []);
      await assert.rejects(
        run(4, {
          tradeShares: {
            $: {
              ...buy.tradeShares.$,
              action: 'sell',
              lastTradeId: cleared.trades[0].id
            }
          }
        }),
        /Not enough shares/
      );
      assert.equal((await tx('fundOrders')).length, 16);
    }
  );
  await check(
    'ETF quotes and rolling portfolio returns use the actual house price move across a rebalance',
    async ({ tx, run, balance }) => {
      await rebalanceFunds(tx);
      await run(4, order(await market(run), 'TOTAL', 1));
      const old = new Date(Date.now() - 2 * 86400000);
      for (const table of ['shareTrades', 'fundOrders', 'sharePrices']) {
        await tx(table).update({ createdAt: old });
      }
      const stale = order(await market(run), 'TOTAL', 1, false);
      await tx('players')
        .whereNot({ id: ids[0] })
        .update({ lastHouseTrade: new Date() });
      await reviewMarket(tx, () => 1);
      await assert.rejects(run(4, stale), /Demand changed/);
      await rebalanceFunds(tx);
      const after = await market(run);
      const total = fund(after, 'TOTAL');
      const member = total.members.find(row => row.playerId === ids[0]);
      assert.equal(member.houseShares, 100);
      assert.equal(member.housePremium, 10);
      assert.equal(member.currentWeight, 0.125);
      assert.equal(total.holdingValue, 118);
      assert.ok(
        after.performance.every(p => p.change === 10 && p.rate === 10 / 108)
      );
      const sell = order(after, 'TOTAL', 1, false);
      assert.equal(sell.tradeShares.$.expectedTotal, 118);
      await run(4, sell);
      assert.equal(await balance(4), 30010);
      const player = await tx('players').where({ id: ids[0] }).first();
      assert.equal(player.sharePrice, 110);
      assert.equal(player.sharesOutstanding, 100);
      assert.equal(player.houseShares, 100);
    }
  );
  await check(
    'overlapping funds share demand, charge exact bulk fills and reject stale or ambiguous orders',
    async ({ tx, run, balance }) => {
      await rebalanceFunds(tx);
      const data = await market(run);
      const first = order(data, 'TOTX', 8);
      await assert.rejects(
        run(4, {
          tradeShares: { $: { ...first.tradeShares.$, playerId: ids[0] } }
        }),
        /Choose one/
      );
      await run(4, first);
      await assert.rejects(run(5, order(data, 'TOTAL', 8)), /Demand changed/);
      const second = order(await market(run), 'TOTAL', 8);
      await run(4, second);
      const all = await market(run);
      assert.ok(
        all.listings.every(
          row => row.outstanding === 3 && row.player.sharePrice === 102
        )
      );
      assert.ok(fund(all, 'TOTAL').members.every(p => p.pooledMicros === 3e6));
      await run(4, order(all, 'TOTX', 3, false));
      await run(4, order(await market(run), 'TOTAL', 8, false));
      await run(4, order(await market(run), 'TOTX', 5, false));
      assert.equal(await balance(4), 30000);
      assert.ok((await tx('players')).every(p => !p.sharesOutstanding));
    }
  );
  await check(
    'department assignments are privileged and daily work swaps positions once, pausing for live matches',
    async ({ tx, run, start, settle, balance }) => {
      const assign = (person, department) => ({
        setDepartment: { $: { playerId: ids[person], department } }
      });
      await assert.rejects(run(0, assign(1, 'Engineering')), /super admin/);
      await tx('players').where({ id: ids[0] }).update({ isSuperAdmin: true });
      await assert.rejects(run(0, assign(1, 'Finance')), /valid department/);
      await run(0, assign(4, 'Engineering'));
      const inactive = await market(run);
      assert.equal(fund(inactive, 'ENG').isActive, false);
      await assert.rejects(run(4, order(inactive, 'ENG', 1)), /unavailable/);
      await run(0, assign(5, 'Engineering'));
      await run(4, order(await market(run), 'ENG', 4));
      const credits = await balance(4);
      await run(0, assign(5, 'Sales'));
      await run(0, assign(6, 'Engineering'));
      assert.deepEqual(
        fund(await market(run), 'ENG').members.map(m => m.playerId),
        ids.slice(4, 6)
      );
      const series = await start();
      await tx('fundPortfolios').update({ rebalancedAt: new Date(0) });
      const work = () => daily({ load: createLoad({ tx }) });
      const retry = await work();
      assert.ok(retry - Date.now() <= 300000 && retry - Date.now() > 290000);
      assert.equal((await tx('fundOrders')).length, 2);
      const paused = await market(run);
      await assert.rejects(run(4, order(paused, 'ENG', 1)), /paused/);
      await settle(series);
      const pre = await market(run);
      await work();
      await assert.rejects(run(4, order(pre, 'ENG', 1)), /changed/);
      const post = await market(run);
      assert.deepEqual(
        fund(post, 'ENG').members.map(m => m.playerId),
        [ids[4], ids[6]]
      );
      assert.equal(await balance(4), credits);
      const fills = await tx('fundOrders').whereNull('tradeId');
      assert.deepEqual(
        fills.map(row => [row.playerId, row.micros]).sort(),
        [
          [ids[5], -2e6],
          [ids[6], 2e6]
        ].sort()
      );
      await work();
      assert.equal((await tx('fundOrders')).length, 4);
      await run(0, assign(6, null));
      await tx('fundPortfolios').update({ rebalancedAt: new Date(0) });
      await work();
      const cash = await market(run);
      assert.equal(fund(cash, 'ENG').cashWeight, 1);
      assert.equal(fund(cash, 'ENG').isActive, false);
      await run(4, order(cash, 'ENG', 4, false));
      assert.equal(await balance(4), credits + 400);
    }
  );
  await check(
    'ETF spreads can close and leveraged calls settle once per scored game at the basket price',
    async ({ run, tx, start, settle, balance }) => {
      await rebalanceFunds(tx);
      const chain = async symbol =>
        (
          await run(4, {
            optionMarket: {
              $: { fundSymbol: symbol, games: 3 },
              sharePrice: {},
              priceId: {},
              lastOptionId: {},
              quotes: {
                strike: {},
                shortStrike: {},
                bid: {},
                ask: {},
                kind: {},
                maxPayout: {},
                delta: {},
                gamma: {},
                theta: {},
                vega: {}
              },
              positions: { id: {}, priceId: {}, bid: {}, fundSymbol: {} }
            }
          })
        ).optionMarket;
      const buy = async (symbol, kind) => {
        const data = await chain(symbol);
        const q = data.quotes.find(
          row => row.kind === kind && row.strike === 100
        );
        assert.ok(q && q.bid < q.ask && Number.isFinite(q.delta));
        await run(4, {
          openOption: {
            $: {
              fundSymbol: symbol,
              kind,
              strike: q.strike,
              shortStrike: q.shortStrike,
              quantity: 2,
              games: 3,
              expectedAsk: q.ask,
              lastOptionId: data.lastOptionId,
              priceId: data.priceId
            }
          }
        });
        return q;
      };
      assert.deepEqual((await chain('ENG')).quotes, []);
      const spread = await buy('TOTAL', 'callSpread');
      const [{ id, priceId, bid }] = (await chain('TOTAL')).positions;
      await run(4, { closeOption: { $: { id, priceId, expectedBid: bid } } });
      assert.equal(await balance(4), 30000 + 2 * (bid - spread.ask));
      const call = await buy('TOTX', 'call');
      const prior = await balance(4);
      assert.equal(call.maxPayout, 156);
      assert.deepEqual(await tx('fundOrders'), []);
      for (let i = 0; i < 3; i++) {
        const series = await start();
        await settle(series, 4);
        const pos = await tx('optionPositions')
          .where({ fundSymbol: 'TOTX' })
          .first();
        assert.equal(pos.remaining, 2 - i);
      }
      const final = await tx('optionPositions')
        .where({ fundSymbol: 'TOTX' })
        .first();
      const price = fund(await market(run), 'TOTX').sharePrice;
      assert.equal(final.status, 'expired');
      assert.equal(final.closePrice, price);
      assert.equal(await balance(4), prior + 2 * Math.max(0, price - 100));
      const { fundHistory } = await run(4, {
        fundHistory: {
          $: { fundSymbol: 'TOTX', interval: 'game', size: 24, offset: 0 },
          close: {},
          games: {}
        }
      });
      assert.equal(fundHistory.length, 3);
      assert.equal(fundHistory.at(-1).close, price);
      assert.deepEqual((await market(run)).performance, []);
    }
  );
  await check(
    'replay values the next game with its prior basket and never writes actual orders',
    async ({ tx }) => {
      for (let game = 0; game < 3; game++) {
        const gameId = createId();
        await tx('sharePrices').insert(
          ids.slice(0, 4).map((playerId, i) => ({
            playerId,
            gameId,
            price: game === 0 ? 100 : i < 2 ? 110 : 90,
            previousPrice: 100,
            margin: (i < 2 ? 1 : -1) * (game + 2),
            expectedMargin: 0,
            createdAt: new Date(2026, 8, game + 1, 14)
          }))
        );
      }
      await replayFundPrices(tx);
      const rows = await tx('fundPrices')
        .where({ symbol: 'EDGE' })
        .orderBy('id');
      assert.equal(rows.length, 2);
      assert.ok(rows.every(r => r.isReconstructed));
      assert.equal(rows[0].price, 104);
      assert.deepEqual(await tx('fundOrders'), []);
      assert.ok((await tx('players')).every(p => p.sharePrice === 100));
    }
  );
});

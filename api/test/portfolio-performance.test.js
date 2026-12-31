import assert from 'node:assert/strict';

import rebalanceFunds from '#src/functions/rebalance-funds.js';
import matchFixture from '#test-support/match-fixture.js';

const ago = days => new Date(Date.now() - days * 86400000);
const portfolio = async run =>
  (
    await run(4, {
      market: {
        credits: {},
        performance: { days: {}, change: {}, rate: {} },
        listings: { holdingValue: {} },
        funds: { symbol: {}, shares: {}, holdingValue: {} }
      }
    })
  ).market;

matchFixture(
  'portfolio performance and trade tape',
  async ({ check, ids, createId }) => {
    await check(
      'rolling windows account for partial sales, new investments, outside demand and exclude reward credits',
      async ({ tx, run }) => {
        const playerId = ids[0];
        const ownerId = ids[4];
        await tx('players')
          .where({ id: playerId })
          .update({ sharePrice: 115, sharesOutstanding: 4 });
        await tx('sharePrices').insert([
          {
            playerId,
            gameId: createId(),
            previousPrice: 102,
            price: 109,
            margin: 4,
            expectedMargin: 1,
            createdAt: ago(10)
          },
          {
            playerId,
            gameId: createId(),
            previousPrice: 108,
            price: 113,
            margin: 2,
            expectedMargin: 2,
            createdAt: ago(2)
          }
        ]);
        await tx('shareTrades').insert([
          {
            playerId,
            ownerId,
            shares: 2,
            price: 102,
            total: 203,
            createdAt: ago(20)
          },
          {
            playerId,
            ownerId,
            shares: -1,
            price: 108,
            total: 109,
            createdAt: ago(5)
          },
          {
            playerId,
            ownerId,
            shares: 1,
            price: 114,
            total: 114,
            createdAt: ago(0.5)
          },
          {
            playerId,
            ownerId: ids[3],
            shares: 2,
            price: 115,
            total: 229,
            createdAt: ago(0.25)
          }
        ]);
        const before = await portfolio(run);
        assert.deepEqual(before.performance, [
          { days: 1, change: 2, rate: 2 / 227 },
          { days: 7, change: 7, rate: 7 / 331 },
          { days: 30, change: 21, rate: 21 / 317 }
        ]);
        await tx('players').where({ id: ownerId }).increment('credits', 100000);
        assert.deepEqual(
          (await portfolio(run)).performance,
          before.performance
        );
      }
    );
    await check(
      'ETF valuation uses the previous weights and share demand when the daily basket changed',
      async ({ run, tx }) => {
        await tx('players')
          .whereIn('id', ids.slice(0, 2))
          .update({ department: 'Sales' });
        await rebalanceFunds(tx);
        const { revision } = await tx('fundPortfolios')
          .where({ symbol: 'SALES' })
          .first();
        await run(4, {
          tradeShares: {
            $: {
              fundSymbol: 'SALES',
              quantity: 4,
              action: 'buy',
              lastTradeId: null,
              priceId: revision,
              expectedPrice: 100,
              expectedTotal: 406
            }
          }
        });
        await tx('shareTrades').update({ createdAt: ago(3) });
        await tx('fundOrders').update({ createdAt: ago(3) });
        await tx('players').where({ id: ids[1] }).update({ department: null });
        await tx('players')
          .where({ id: ids[2] })
          .update({ department: 'Sales' });
        await rebalanceFunds(tx);
        const after = await portfolio(run);
        assert.ok(
          after.performance.every(row => row.change === 0 && row.rate === 0)
        );
        await run(5, {
          tradeShares: {
            $: {
              playerId: ids[2],
              action: 'buy',
              quantity: 2,
              expectedPrice: 102,
              expectedTotal: 205,
              lastTradeId: null
            }
          }
        });
        const moved = await portfolio(run);
        assert.ok(
          moved.performance.every(
            row => row.change === 2 && row.rate === 2 / 406
          )
        );
      }
    );
    await check(
      'a mixed tape lists the last ten actual fills, including both spread legs and early exits, with no synthetic expiry sale',
      async ({ tx, run }) => {
        const playerId = ids[1];
        const ownerId = ids[3];
        await tx('shareTrades').insert(
          Array.from({ length: 11 }, (_, i) => ({
            ownerId,
            playerId,
            price: 101,
            shares: 1,
            total: 101,
            createdAt: ago(25 - i)
          }))
        );
        const position = {
          ownerId,
          kind: 'callSpread',
          strike: 95,
          shortStrike: 110,
          games: 5,
          quantity: 3,
          ask: 4,
          entryIv: 0.09,
          entryPrice: 100,
          maxPayout: 15
        };
        await tx('optionPositions').insert([
          {
            ...position,
            playerId,
            status: 'expired',
            remaining: 0,
            closePrice: 102,
            payout: 21,
            createdAt: ago(5),
            closedAt: ago(0.5)
          },
          {
            ...position,
            fundSymbol: 'TOTX',
            status: 'sold',
            remaining: 4,
            closePrice: 104,
            payout: 15,
            createdAt: ago(4),
            closedAt: ago(1)
          }
        ]);
        await tx('shareTrades').insert({
          ownerId,
          playerId,
          shares: -1,
          price: 103,
          total: 104,
          createdAt: ago(2)
        });
        const { market } = await run(4, {
          market: {
            trades: { id: {} },
            activity: {
              shares: {},
              kind: {},
              ticker: {},
              strike: {},
              shortStrike: {},
              games: {},
              total: {}
            }
          }
        });
        assert.deepEqual(market.trades, []);
        assert.equal(market.activity.length, 10);
        assert.deepEqual(
          market.activity
            .slice(0, 4)
            .map(row => [row.ticker, row.kind, row.shares, row.total]),
          [
            ['TOTX', 'callSpread', -3, 15],
            ['PLR1', null, -1, 104],
            ['TOTX', 'callSpread', 3, 12],
            ['PLR1', 'callSpread', 3, 12]
          ]
        );
        assert.equal(market.activity[0].strike, 95);
        assert.equal(market.activity[0].shortStrike, 110);
        assert.equal(market.activity[0].games, 5);
      }
    );
    await check(
      'open contracts are marked at the current bid and realized option proceeds count even after closing',
      async ({ tx, run }) => {
        const playerId = ids[0];
        const position = {
          ownerId: ids[4],
          playerId,
          kind: 'call',
          strike: 100,
          shortStrike: null,
          games: 5,
          remaining: 5,
          quantity: 3,
          ask: 9,
          entryIv: 0.08,
          entryPrice: 100,
          maxPayout: 130
        };
        await tx('optionPositions').insert(position);
        const {
          optionMarket: {
            positions: [{ bid }]
          }
        } = await run(4, {
          optionMarket: { $: { playerId }, positions: { bid: {} } }
        });
        const current = await portfolio(run);
        assert.ok(
          current.performance.every(row => row.change === 3 * (bid - 9))
        );
        await tx('optionPositions').insert({
          ...position,
          quantity: 2,
          status: 'sold',
          payout: 24,
          closePrice: 112,
          closedAt: new Date()
        });
        assert.ok(
          (await portfolio(run)).performance.every(
            row => row.change === 3 * (bid - 9) + 6
          )
        );
      }
    );
  }
);

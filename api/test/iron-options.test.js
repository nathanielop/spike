import assert from 'node:assert/strict';
import test from 'node:test';

import getOptionChain from '#src/functions/get-option-chain.js';
import getOptionModel from '#src/functions/get-option-model.js';
import optionPayoff from '#src/functions/option-payoff.js';
import rebalanceFunds from '#src/functions/rebalance-funds.js';
import matchFixture from '#test-support/match-fixture.js';
import getOptionProfile from '../../www/src/functions/get-option-profile.js';

test('every expiry graph agrees with server settlement at the strikes, break-evens and both tails', () => {
  for (const spot of [1, 12, 100, 320]) {
    for (const games of [3, 5, 10]) {
      for (const leverage of [1, 2]) {
        const model = getOptionModel(spot, [1, 5, 11, 2, 7], leverage);
        const chain = getOptionChain(model, games, false);
        const limit = 26 * leverage * games;
        for (const q of chain) {
          const profile = getOptionProfile(q, 7);
          const { legs, breakEvens, profit } = profile;
          const prices = [
            Math.max(1, spot - limit),
            spot,
            spot + limit,
            ...legs.map(l => l.strike),
            ...breakEvens
          ];
          assert.equal(breakEvens.length, q.wingWidth ? 2 : 1);
          for (const price of breakEvens) assert.equal(profit(price), 0);
          for (const price of prices) {
            assert.ok(price >= 1);
            assert.equal(profit(price), 7 * (optionPayoff(q, price) - q.ask));
            assert.ok(profit(price) >= -q.ask * 7);
            if (Math.abs(price - spot) <= limit) {
              assert.ok(profit(price) <= (q.maxPayout - q.ask) * 7);
            }
          }
          if (q.wingWidth) {
            assert.equal(legs.length, 4);
            assert.equal(legs.filter(l => l.sign === 1).length, 2);
            assert.equal(
              new Set(legs.map(l => l.strike)).size,
              q.kind === 'ironCondor' ? 4 : 3
            );
            assert.equal(Math.min(...prices.map(profit)), -q.ask * 7);
            assert.equal(
              Math.max(...prices.map(profit)),
              (q.wingWidth - q.ask) * 7
            );
          }
        }
      }
    }
  }
});

test('all wings and break-even prices stay inside the possible expiry range even after extreme games', () => {
  for (const leverage of [1, 2]) {
    for (const spot of [1, 25, 150, 900]) {
      for (const games of [3, 5, 10]) {
        const model = getOptionModel(
          spot,
          Array(30).fill(26 * leverage),
          leverage
        );
        const limit = games * model.maxMove;
        const left = Math.max(1, spot - limit);
        const right = spot + limit;
        for (const q of getOptionChain(model, games, false)) {
          const { legs, breakEvens, profit } = getOptionProfile(q, 1);
          const prices = [
            left,
            right,
            ...legs.map(l => l.strike),
            ...breakEvens
          ];
          assert.ok(prices.every(p => p >= left && p <= right));
          assert.equal(Math.min(...prices.map(profit)), -q.ask);
          assert.equal(Math.max(...prices.map(profit)), q.maxPayout - q.ask);
        }
      }
    }
  }
});

test('iron quotes match their four Greeks and opposite positions cannot lock in a profit', () => {
  const model = getOptionModel(100, [5, 11, 0, 7]);
  for (const games of [3, 5, 10]) {
    const chain = getOptionChain(model, games);
    const irons = chain.filter(q => q.wingWidth && !q.isShort);
    assert.equal(new Set(irons.map(q => q.kind)).size, 2);
    for (const long of irons) {
      const { strike, bodyRadius, wingWidth } = long;
      const short = chain.find(
        q =>
          q.isShort &&
          q.strike === strike &&
          q.bodyRadius === bodyRadius &&
          q.wingWidth === wingWidth
      );
      assert.deepEqual(short, model.quote({ ...short, games }));
      assert.equal(short.ask, wingWidth - long.bid);
      assert.equal(short.bid, wingWidth - long.ask);
      assert.ok(
        short.ask + long.ask > wingWidth && short.bid + long.bid < wingWidth
      );
      for (const p of [
        1,
        strike - bodyRadius - 1,
        strike,
        strike + bodyRadius + 1,
        200
      ]) {
        assert.equal(optionPayoff(short, p) + optionPayoff(long, p), wingWidth);
      }
      const { legs } = getOptionProfile(long, 1);
      for (const field of ['delta', 'gamma', 'theta', 'vega']) {
        const expected = legs.reduce(
          (sum, leg) =>
            sum +
            leg.sign *
              model.quote({ kind: leg.side, strike: leg.strike, games })[field],
          0
        );
        assert.ok(Math.abs(long[field] - expected) < 1e-9);
        assert.equal(short[field], -long[field]);
      }
    }
  }
});

matchFixture('iron positions', async ({ check, ids }) => {
  const direct = { playerId: ids[0] };
  const fund = { fundSymbol: 'TOTAL' };
  const fields = {
    kind: {},
    strike: {},
    shortStrike: {},
    bodyRadius: {},
    wingWidth: {},
    isShort: {},
    ask: {},
    bid: {}
  };
  const chain = async (run, asset) =>
    (
      await run(4, {
        optionMarket: {
          $: { ...asset, games: 3 },
          priceId: {},
          lastOptionId: {},
          sharePrice: {},
          quotes: fields,
          positions: {
            ...fields,
            id: {},
            quantity: {},
            priceId: {},
            remaining: {}
          },
          history: {
            ...fields,
            quantity: {},
            payout: {},
            sharePrice: {},
            status: {}
          }
        }
      })
    ).optionMarket;
  const order = async (run, asset, kind, isShort) => {
    const data = await chain(run, asset);
    const quote = data.quotes.find(
      q =>
        q.kind === kind && q.isShort === isShort && q.strike === data.sharePrice
    );
    const { strike, shortStrike, bodyRadius, wingWidth, ask } = quote;
    return {
      ...asset,
      kind,
      strike,
      shortStrike,
      bodyRadius,
      wingWidth,
      isShort,
      games: 3,
      quantity: 3,
      expectedAsk: ask,
      priceId: data.priceId,
      lastOptionId: data.lastOptionId
    };
  };
  const open = (run, input, owner = 4) =>
    run(owner, { openOption: { $: input } });
  const close = (run, { id, priceId, bid }) =>
    run(4, { closeOption: { $: { id, priceId, expectedBid: bid } } });
  const tape = async run =>
    (
      await run(5, {
        market: {
          activity: {
            kind: {},
            strike: {},
            bodyRadius: {},
            wingWidth: {},
            shares: {},
            price: {},
            total: {},
            ticker: {}
          }
        }
      })
    ).market.activity;

  await check(
    'self options, uncovered sales, malformed legs, stale quotes and over-budget orders never debit credits',
    async ({ run, tx, balance }) => {
      const input = await order(run, direct, 'ironCondor', true);
      await assert.rejects(open(run, input, 0), /on yourself/);
      const call = await order(run, direct, 'call', false);
      await assert.rejects(open(run, { ...call, isShort: true }), /changed/);
      for (const override of [
        { bodyRadius: 0 },
        { wingWidth: null },
        { kind: 'ironButterfly' },
        { shortStrike: input.strike + 5 },
        { expectedAsk: input.expectedAsk + 1 },
        { wingWidth: 0 },
        { strike: 1 }
      ]) {
        await assert.rejects(open(run, { ...input, ...override }), /changed/);
      }
      await assert.rejects(
        open(run, {
          ...input,
          quantity: Math.floor(30000 / input.expectedAsk) + 1
        }),
        /Not enough/
      );
      assert.equal(await balance(4), 30000);
      assert.deepEqual(await tx('optionPositions'), []);
    }
  );

  await check(
    'a short fill reserves only max loss, marks the portfolio at buyback and publishes both premium fills',
    async ({ run, balance, start }) => {
      const input = await order(run, direct, 'ironCondor', true);
      const { quantity, wingWidth, expectedAsk } = input;
      const { openOption } = await open(run, input);
      assert.equal(openOption, 30000 - expectedAsk * quantity);
      assert.equal(await balance(4), openOption);
      await assert.rejects(open(run, input), /changed/);
      const [held] = (await chain(run, direct)).positions;
      assert.equal(held.isShort, true);
      const [sale] = await tape(run);
      assert.equal(sale.shares, -quantity);
      assert.equal(sale.price, wingWidth - expectedAsk);
      assert.equal(sale.total, sale.price * quantity);
      assert.equal(sale.bodyRadius, input.bodyRadius);
      const { market } = await run(4, {
        market: { performance: { change: {} } }
      });
      assert.deepEqual(
        market.performance.map(p => p.change),
        Array(3).fill((held.bid - held.ask) * quantity)
      );
      const series = await start();
      await assert.rejects(close(run, held), /paused/);
      await run(0, { deleteGame: { $: { id: series.game } } });
      await assert.rejects(
        close(run, { ...held, bid: held.bid + 1 }),
        /changed/
      );
      await close(run, held);
      assert.equal(await balance(4), openOption + quantity * held.bid);
      const [purchase] = await tape(run);
      assert.equal(purchase.shares, quantity);
      assert.equal(purchase.total, (wingWidth - held.bid) * quantity);
      assert.ok(purchase.price > sale.price);
      await assert.rejects(close(run, held), /unavailable/);
    }
  );

  await check(
    'a short wing at maximum loss can be bought back without a second debit',
    async ({ run, balance, start, settle }) => {
      const input = await order(run, direct, 'ironButterfly', true);
      await open(run, input);
      await settle(await start(), 0);
      await settle(await start(), 0);
      const [held] = (await chain(run, direct)).positions;
      assert.equal(held.bid, 0);
      const remaining = await balance(4);
      await close(run, held);
      assert.equal(await balance(4), remaining);
      const [fill] = await tape(run);
      assert.equal(fill.price, input.wingWidth);
      assert.equal(fill.shares, input.quantity);
      await settle(await start(), 0);
      assert.equal(await balance(4), remaining);
    }
  );
  await check(
    'long and short butterflies and condors settle together at their plotted player or ETF values exactly once',
    async ({ run, tx, balance, start, settle }) => {
      await rebalanceFunds(tx);
      for (const [asset, kind] of [
        [direct, 'ironCondor'],
        [fund, 'ironButterfly']
      ]) {
        for (const short of [false, true]) {
          await open(run, await order(run, asset, kind, short));
        }
      }
      assert.equal((await tape(run)).length, 4);
      const reserved = await balance(4);
      for (let i = 0; i < 3; i++) await settle(await start(), 0);
      let expected = 30000;
      for (const asset of [direct, fund]) {
        const { history, positions } = await chain(run, asset);
        assert.equal(history.length, 2);
        assert.deepEqual(positions, []);
        assert.equal(
          history[0].payout + history[1].payout,
          history[0].wingWidth * 3
        );
        for (const q of history) {
          const { profit } = getOptionProfile(q, q.quantity);
          assert.equal(q.status, 'expired');
          assert.equal(q.payout - q.ask * q.quantity, profit(q.sharePrice));
          expected += profit(q.sharePrice);
        }
      }
      assert.ok(expected > reserved && expected < 30000);
      assert.equal(await balance(4), expected);
      await settle(await start());
      assert.equal(await balance(4), expected);
      assert.equal((await tape(run)).length, 4);
    }
  );
});

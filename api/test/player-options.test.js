import assert from 'node:assert/strict';
import test from 'node:test';

import getOptionChain from '#src/functions/get-option-chain.js';
import getOptionModel from '#src/functions/get-option-model.js';
import optionPayoff from '#src/functions/option-payoff.js';
import reviewMarket from '#src/functions/review-market.js';
import matchFixture from '#test-support/match-fixture.js';

test('house bids and asks bracket the modeled payout with a volatility-dependent edge', () => {
  const model = getOptionModel(100, []);
  assert.equal(model.iv, 0.08);
  const volatile = getOptionModel(100, [15, 18, 24]);
  assert.ok(volatile.iv > model.iv);
  assert.ok(volatile.edge > model.edge);
  assert.equal(getOptionModel(1, []).edge, 0.05);
  const moves = [3, 4, 5, 6, 7, 9, 10, 14].flatMap(n => [n, -n]);
  let prices = [100];
  for (let i = 0; i < 3; i++) {
    prices = prices.flatMap(p => moves.map(m => p + m));
  }
  const chain = getOptionChain(model, 3);
  assert.equal(new Set(chain.map(q => q.kind)).size, 6);
  for (const offer of chain) {
    const fair =
      prices.reduce((sum, p) => sum + optionPayoff(offer, p), 0) /
      prices.length;
    if (offer.isShort) {
      const longFair = offer.wingWidth - fair;
      assert.equal(
        offer.ask,
        offer.wingWidth - Math.floor(longFair * (1 - model.edge))
      );
      assert.equal(
        offer.bid,
        offer.wingWidth - Math.ceil(longFair * (1 + model.edge))
      );
    } else {
      assert.equal(offer.ask, Math.ceil(fair * (1 + model.edge)));
      assert.equal(offer.bid, Math.floor(fair * (1 - model.edge)));
    }
    assert.ok(offer.bid < fair && fair < offer.ask);
    assert.ok(offer.ask < offer.maxPayout);
  }
});

test('opposite spreads on the same strikes cost more than their fixed combined payout', () => {
  for (const games of [3, 5, 10]) {
    const offers = getOptionChain(getOptionModel(100, [2, 12, 19]), games);
    const calls = offers.filter(offer => offer.kind === 'callSpread');
    let pairs = 0;
    for (const call of calls) {
      const put = offers.find(
        offer =>
          offer.kind === 'putSpread' &&
          offer.shortStrike === call.strike &&
          offer.strike === call.shortStrike
      );
      if (!put) continue;
      pairs++;
      const width = call.shortStrike - call.strike;
      assert.ok(call.ask + put.ask > width);
      assert.ok(call.bid + put.bid < width);
      for (const price of [1, 100, 200]) {
        assert.equal(
          optionPayoff(call, price) + optionPayoff(put, price),
          width
        );
      }
    }
    assert.ok(pairs > 0);
  }
});

test('long options and vertical spreads cannot generate a negative settlement', () => {
  const call = { kind: 'callSpread', strike: 100, shortStrike: 110 };
  const put = { kind: 'putSpread', strike: 100, shortStrike: 90 };
  const prices = [1, 95, 100, 105, 200];
  assert.deepEqual(
    prices.map(p => optionPayoff(call, p)),
    [0, 0, 0, 5, 10]
  );
  assert.deepEqual(
    prices.map(p => optionPayoff(put, p)),
    [10, 5, 0, 0, 0]
  );
  for (const spot of [1, 8, 50, 100, 1000]) {
    for (const games of [3, 5, 10]) {
      const offers = getOptionChain(getOptionModel(spot, []), games);
      for (const offer of offers) {
        assert.ok(offer.bid > 0 && offer.bid < offer.ask);
        if (offer.shortStrike) {
          assert.equal(
            offer.maxPayout,
            Math.abs(offer.strike - offer.shortStrike)
          );
        }
        for (const extreme of [
          Math.max(1, spot - games * 26),
          spot + games * 26
        ]) {
          const payout = optionPayoff(offer, extreme);
          assert.ok(payout >= 0 && payout <= offer.maxPayout);
        }
      }
    }
  }
});

matchFixture('house options', async ({ check, ids }) => {
  const quote = {
    kind: {},
    strike: {},
    shortStrike: {},
    bid: {},
    ask: {},
    delta: {},
    gamma: {},
    theta: {},
    vega: {},
    maxPayout: {}
  };
  const position = {
    ...quote,
    id: {},
    playerId: {},
    name: {},
    priceId: {},
    sharePrice: {},
    inPlay: {},
    games: {},
    remaining: {},
    quantity: {},
    entryPrice: {},
    entryIv: {},
    status: {},
    payout: {},
    createdAt: {},
    closedAt: {}
  };
  const market = async (run, owner, player, games = 3) =>
    (
      await run(owner, {
        optionMarket: {
          $: { playerId: ids[player], games },
          credits: {},
          lastOptionId: {},
          sharePrice: {},
          priceId: {},
          iv: {},
          sampleSize: {},
          inPlay: {},
          isActive: {},
          quotes: quote,
          positions: position,
          history: position
        }
      })
    ).optionMarket;
  const order = async (run, owner, player, kind, games = 3) => {
    const data = await market(run, owner, player, games);
    const offer = data.quotes.find(
      q => q.kind === kind && q.strike === data.sharePrice
    );
    const { strike, shortStrike, ask } = offer;
    return {
      playerId: ids[player],
      kind,
      strike,
      shortStrike,
      games,
      quantity: 2,
      expectedAsk: ask,
      priceId: data.priceId,
      lastOptionId: data.lastOptionId
    };
  };
  const buy = (run, owner, input) => run(owner, { openOption: { $: input } });
  const sell = (run, owner, { id, priceId, bid }) =>
    run(owner, { closeOption: { $: { id, priceId, expectedBid: bid } } });

  await check(
    'a player has no quotes for themselves and cannot use anyone else’s quote to trade their own options',
    async ({ run, tx, balance }) => {
      assert.deepEqual((await market(run, 0, 0)).quotes, []);
      for (const kind of ['call', 'put', 'callSpread', 'putSpread']) {
        const input = await order(run, 4, 0, kind);
        await assert.rejects(buy(run, 0, input), /options on yourself/);
      }
      assert.deepEqual(await tx('optionPositions'), []);
      assert.equal(await balance(0), 30000);
    }
  );

  await check(
    'rejects unsupported strategies, stale and unaffordable orders without debiting credits',
    async ({ run, tx, balance }) => {
      const input = await order(run, 4, 0, 'callSpread');
      await assert.rejects(market(run, null, 0), /Sign in/);
      await assert.rejects(buy(run, null, input), /Sign in/);
      for (const override of [
        { kind: 'sellCall' },
        { kind: 'putSpread' },
        { kind: 'call' },
        { shortStrike: null },
        { shortStrike: input.strike - 1 },
        { strike: 0 },
        { quantity: 0 },
        { quantity: 0.5 },
        { quantity: -1 },
        { games: 4 },
        { expectedAsk: 1 },
        { priceId: 1 },
        { lastOptionId: 1 }
      ]) {
        await assert.rejects(buy(run, 4, { ...input, ...override }));
      }
      await assert.rejects(
        buy(run, 4, { ...input, quantity: 30001 }),
        /Not enough credits/
      );
      assert.equal(await balance(4), 30000);
      assert.equal((await tx('optionPositions')).length, 0);
      const { openOption } = await buy(run, 4, input);
      assert.equal(openOption, 30000 - input.quantity * input.expectedAsk);
      await assert.rejects(buy(run, 4, input), /changed/);
      assert.equal(await balance(4), openOption);
    }
  );

  await check(
    'only the owner can sell a whole position once and both sides pause during play',
    async ({ run, start, balance, tx }) => {
      const input = await order(run, 4, 0, 'putSpread', 10);
      const { openOption } = await buy(run, 4, input);
      const {
        positions: [held]
      } = await market(run, 4);
      assert.equal(held.entryPrice, 100);
      assert.equal(held.entryIv, 0.08);
      assert.equal(held.remaining, 10);
      assert.equal(held.ask, input.expectedAsk);
      const offer = (await market(run, 4, 0, 10)).quotes.find(
        q =>
          q.kind === held.kind &&
          q.strike === held.strike &&
          q.shortStrike === held.shortStrike
      );
      for (const name of ['delta', 'gamma', 'theta', 'vega']) {
        assert.equal(held[name], offer[name]);
        assert.ok(Number.isFinite(held[name]));
      }
      assert.deepEqual((await market(run, 5)).positions, []);
      await assert.rejects(sell(run, 5, held), /unavailable/);
      await assert.rejects(
        sell(run, 4, { ...held, bid: held.bid + 1 }),
        /bid changed/
      );
      const next = await order(run, 4, 0, 'call');
      const series = await start();
      const paused = await market(run, 4, 0);
      assert.equal(paused.inPlay, true);
      assert.equal(paused.positions[0].inPlay, true);
      await assert.rejects(buy(run, 4, next), /paused/);
      await assert.rejects(sell(run, 4, held), /paused/);
      await run(0, { deleteGame: { $: { id: series.game } } });
      await tx('players').where({ id: ids[0] }).update({ isActive: false });
      await assert.rejects(buy(run, 4, next), /unavailable/);
      const { closeOption } = await sell(run, 4, held);
      assert.equal(closeOption, openOption + held.bid * held.quantity);
      assert.ok(closeOption < 30000);
      await assert.rejects(sell(run, 4, held), /unavailable/);
      assert.equal(await balance(4), closeOption);
      const closed = await market(run, 4, 0);
      assert.deepEqual(closed.positions, []);
      assert.equal(closed.history[0].status, 'sold');
      assert.equal(closed.history[0].payout, held.bid * held.quantity);
      assert.equal(closed.history[0].delta, null);
    }
  );

  await check(
    'reprices an open option after a game and rejects an obsolete price version',
    async ({ run, start, settle, balance }) => {
      const input = await order(run, 4, 0, 'call', 5);
      const { openOption } = await buy(run, 4, input);
      const {
        positions: [before]
      } = await market(run, 4, 0);
      await settle(await start(), 0);
      const {
        positions: [after],
        sampleSize,
        iv
      } = await market(run, 4, 0);
      assert.equal(sampleSize, 1);
      assert.equal(after.remaining, 4);
      assert.notEqual(iv, before.entryIv);
      assert.ok(after.bid > before.bid);
      assert.ok(after.delta > before.delta);
      assert.equal(after.sharePrice, 121);
      const expected = getOptionModel(121, [21]).quote({ ...input, games: 4 });
      for (const name of ['delta', 'gamma', 'theta', 'vega']) {
        assert.equal(after[name], expected[name]);
      }
      await assert.rejects(
        sell(run, 4, { ...after, priceId: before.priceId }),
        /price changed/
      );
      await sell(run, 4, after);
      assert.equal(await balance(4), openOption + after.bid * after.quantity);
    }
  );

  await check(
    'demand cannot raise option bids, change volatility, consume a game or inflate settlement',
    async ({ run, tx, start, settle, balance }) => {
      const input = await order(run, 4, 0, 'call');
      const { openOption } = await buy(run, 4, input);
      const before = await market(run, 4, 0);
      await run(5, {
        tradeShares: {
          $: {
            playerId: ids[0],
            action: 'buy',
            quantity: 4,
            expectedPrice: 100,
            expectedTotal: 408,
            lastTradeId: null
          }
        }
      });
      assert.deepEqual(await market(run, 4, 0), before);
      await tx('players')
        .whereNot({ id: ids[0] })
        .update({ lastHouseTrade: new Date() });
      await reviewMarket(tx, () => 1);
      assert.deepEqual(await market(run, 4, 0), before);
      for (let i = 0; i < 3; i++) await settle(await start(), 0);
      const result = await market(run, 4, 0);
      const { sharePrice, houseShares, housePremium } = await tx('players')
        .where({ id: ids[0] })
        .first();
      assert.equal(houseShares, 100);
      assert.equal(housePremium, 10);
      assert.equal(result.sharePrice, sharePrice - 3 - housePremium);
      assert.equal(result.sampleSize, 3);
      const payout = input.quantity * (result.sharePrice - input.strike);
      assert.equal(result.history[0].payout, payout);
      assert.equal(result.history[0].sharePrice, result.sharePrice);
      assert.equal(await balance(4), openOption + payout);
    }
  );

  await check(
    'expiry credits only the underlying games, combines payouts and settles every owner exactly once',
    async ({ run, tx, start, settle, balance, place }) => {
      for (const [owner, stock, kind] of [
        [4, 0, 'call'],
        [4, 0, 'callSpread'],
        [4, 0, 'put'],
        [4, 2, 'putSpread'],
        [4, 7, 'put'],
        [5, 2, 'put'],
        [0, 1, 'call']
      ]) {
        await buy(run, owner, await order(run, owner, stock, kind));
      }
      const before = await Promise.all([0, 4, 5].map(balance));
      const series = await start(3);
      await settle(series, 0);
      const next = await tx('games')
        .where({ seriesId: series.id })
        .whereNull('completedAt')
        .first();
      await settle({ ...series, game: next.id }, 0);
      assert.equal((await market(run, 4, 0)).positions[0].remaining, 1);
      assert.equal(await balance(4), before[1]);
      const final = await start();
      const profit = Math.round(100 * (1 / final.teams[0].odds - 1));
      await place(4, final.teams[0], 100, profit);
      await settle(final, 0);
      const winner = await market(run, 4, 0);
      const loser = await market(run, 4, 2);
      const all = await market(run, 4);
      assert.equal(all.history.length, 4);
      assert.equal(all.positions.length, 1);
      assert.equal(all.positions[0].playerId, ids[7]);
      assert.equal(all.positions[0].remaining, 3);
      const call = winner.history.find(h => h.kind === 'call');
      const put = winner.history.find(h => h.kind === 'put');
      assert.equal(put.payout, 0);
      assert.equal(call.payout, 2 * (winner.sharePrice - 100));
      for (const item of all.history) {
        assert.equal(item.status, 'expired');
        assert.equal(item.remaining, 0);
        assert.ok(item.closedAt);
        if (item.shortStrike) {
          assert.equal(
            item.payout,
            item.quantity * Math.abs(item.shortStrike - item.strike)
          );
        }
      }
      assert.equal(await balance(0), before[0] + 3 * 60 + call.payout);
      const expected =
        before[1] + profit + all.history.reduce((sum, h) => sum + h.payout, 0);
      assert.equal(await balance(4), expected);
      assert.equal(await balance(5), before[2] + 2 * (100 - loser.sharePrice));
      await assert.rejects(sell(run, 4, call), /unavailable/);
      await assert.rejects(settle(final, 0), /already been completed/);
      assert.equal(await balance(4), expected);
    }
  );
});

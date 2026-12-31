import assert from 'node:assert/strict';
import test from 'node:test';

import getOptionChain from '#src/functions/get-option-chain.js';
import getOptionModel from '#src/functions/get-option-model.js';
import optionPayoff from '#src/functions/option-payoff.js';

const compare = (value, expected) =>
  assert.ok(Math.abs(value - expected) < 1e-9, `${value} ≠ ${expected}`);

test('Greeks track changes in fair payout, including near the price floor and one game from expiry', () => {
  const moves = [3, 4, 5, 6, 7, 9, 10, 14].flatMap(n => [n, -n]);
  const value = (option, price, games, scale = 1) => {
    if (!games) return optionPayoff(option, price);
    return (
      moves.reduce(
        (sum, move) =>
          sum +
          value(option, Math.max(1, price + move * scale), games - 1, scale),
        0
      ) / moves.length
    );
  };
  for (const spot of [1, 2, 12, 100]) {
    const model = getOptionModel(spot, []);
    for (const kind of ['call', 'put']) {
      for (const games of [1, 3]) {
        const option = { kind, strike: Math.max(7, spot), games };
        const q = model.quote(option);
        const fair = value(option, spot, games);
        const up = value(option, spot + 1, games);
        const down = value(option, Math.max(1, spot - 1), games);
        compare(q.delta, (up - down) / (spot === 1 ? 1 : 2));
        compare(
          q.gamma,
          spot === 1
            ? value(option, 3, games) - 2 * up + fair
            : up - 2 * fair + down
        );
        compare(q.theta, value(option, spot, games - 1) - fair);
        compare(
          q.vega,
          value(option, spot, games, (model.iv + 0.01) / model.iv) - fair
        );
        assert.ok(kind === 'call' ? q.delta >= 0 : q.delta <= 0);
      }
    }
  }
});

test('vertical Greeks are net of the short leg and leave all bid and ask prices unchanged', () => {
  const model = getOptionModel(100, [5, 21, 0, 3, 2, 8, 12]);
  for (const games of [3, 5, 10]) {
    const offers = getOptionChain(model, games);
    const prices = getOptionChain(model, games, false);
    assert.equal(offers.length, prices.length);
    for (const [i, offer] of offers.entries()) {
      assert.equal(offer.ask, prices[i].ask);
      assert.equal(offer.bid, prices[i].bid);
      if (!offer.shortStrike) continue;
      const kind = offer.kind === 'callSpread' ? 'call' : 'put';
      const long = model.quote({ kind, strike: offer.strike, games });
      const short = model.quote({ kind, strike: offer.shortStrike, games });
      for (const field of ['delta', 'gamma', 'theta', 'vega']) {
        compare(offer[field], long[field] - short[field]);
      }
    }
  }
});

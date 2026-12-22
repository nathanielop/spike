import assert from 'node:assert/strict';
import test from 'node:test';

import rules from '#src/constants/casino.js';
import blackjack from '#src/functions/casino/blackjack.js';
import dice from '#src/functions/casino/dice.js';
import handTotal from '#src/functions/casino/hand-total.js';
import plinko from '#src/functions/casino/plinko.js';

test('all 256 Plinko paths return 96.171875% of stakes', () => {
  let paid = 0;
  const counts = Array(9).fill(0);
  for (let path = 0; path < 256; path++) {
    let bit = 0;
    const { payout, details } = plinko(10, () => (path >> bit++) & 1);
    counts[details.slot]++;
    paid += payout;
  }
  assert.deepEqual(counts, [1, 8, 28, 56, 70, 56, 28, 8, 1]);
  assert.equal(paid, 2462);
});

test('all 36 dice totals at every risk return 95.83% to 97.23%', () => {
  for (const choice of ['under', 'over', 'seven']) {
    for (const [risk, multiplier] of rules.dice.entries()) {
      let paid = 0;
      let wins = 0;
      for (let a = 1; a <= 6; a++) {
        for (let b = 1; b <= 6; b++) {
          const values = [a, b];
          const { payout } = dice(10, choice, risk, () => values.shift());
          if (payout) wins++;
          paid += payout;
        }
      }
      assert.equal(wins, choice === 'seven' ? 6 : [15, 10, 6, 3, 1][risk]);
      assert.equal(
        paid,
        wins * Math.round(10 * (choice === 'seven' ? rules.seven : multiplier))
      );
      assert.ok(paid >= 345 && paid <= 350);
    }
  }
  assert.throws(() => dice(10, 'other', 0), /Choose/);
  for (const risk of [-1, 5, 1.5, null]) {
    assert.throws(() => dice(10, 'over', risk), /risk/);
  }
});

test('blackjack handles aces, naturals, ties, hits, busts and standing on soft 17', () => {
  assert.equal(handTotal([0, 13, 8]), 21);
  assert.equal(handTotal([0, 13, 8, 12]), 21);
  const deal = (...cards) =>
    blackjack('blackjack', 10, null, () => cards.shift());
  assert.equal(deal(0, 12, 5, 7).payout, 25);
  assert.equal(deal(0, 9, 0, 11).payout, 10);
  assert.equal(deal(8, 9, 0, 12).payout, 0);
  const { details, payout } = deal(6, 8, 0, 5);
  assert.equal(payout, null);
  assert.equal(blackjack('stand', 10, details).payout, 0);
  assert.equal(blackjack('hit', 10, details, () => 9).payout, 0);
  assert.equal(blackjack('hit', 10, details, () => 4).payout, 20);
  assert.equal(
    blackjack('stand', 10, deal(9, 8, 9, 4).details, () => 9).payout,
    20
  );
});

test('optimal hit or stand with independent draws has the advertised edge', () => {
  const ranks = Array.from({ length: 13 }, (_, i) => i);
  const average = (cards, fn) =>
    cards.reduce((sum, card) => sum + fn(card), 0) / cards.length;
  const memoize = fn => {
    const cache = new Map();
    return cards => {
      const key = [
        handTotal(cards),
        handTotal([...cards, 9]) > 21,
        cards.length === 2
      ].join();
      if (!cache.has(key)) cache.set(key, fn(cards));
      return cache.get(key);
    };
  };
  const expected = average(ranks, up => {
    const holes = ranks.filter(hole => handTotal([up, hole]) !== 21);
    const stand = total => {
      const dealer = memoize(cards => {
        const score = handTotal(cards);
        if (score < 17) return average(ranks, next => dealer([...cards, next]));
        return score > 21 || score < total ? 2 : score === total ? 1 : 0;
      });
      return average(holes, hole => dealer([up, hole]));
    };
    const play = memoize(cards => {
      const total = handTotal(cards);
      if (total > 21) return 0;
      if (total === 21) return cards.length === 2 ? 2.5 : stand(total);
      return Math.max(
        stand(total),
        average(ranks, next => play([...cards, next]))
      );
    });
    return average(ranks, a =>
      average(ranks, b => {
        const push = handTotal([a, b]) === 21 ? 1 : 0;
        return (holes.length * play([a, b]) + (13 - holes.length) * push) / 13;
      })
    );
  });
  assert.equal(((1 - expected) * 100).toFixed(2), '2.42');
});

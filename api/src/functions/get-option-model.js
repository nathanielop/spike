import maxShareChange from '#src/constants/max-share-change.js';
import createOptionPricer from '#src/functions/create-option-pricer.js';
import optionPayoff from '#src/functions/option-payoff.js';

export default (sharePrice, changes) => {
  const moves = [3, 4, 5, 6, 7, 9, 10, 14, ...changes];
  const volatility = Math.sqrt(
    moves.reduce((sum, delta) => sum + delta ** 2, 0) / moves.length
  );
  const iv = volatility / sharePrice;
  const edge = Math.min(0.05, 0.015 + 0.12 * iv);
  const steps = new Map();
  for (const move of moves) {
    for (const delta of [move, -move]) {
      steps.set(delta, (steps.get(delta) ?? 0) + 1 / (2 * moves.length));
    }
  }
  const atFloor = sharePrice === 1;
  const price = createOptionPricer(sharePrice, steps);
  const up = createOptionPricer(sharePrice + 1, steps);
  const other = createOptionPricer(atFloor ? 3 : sharePrice - 1, steps);
  const moreVolatile = createOptionPricer(sharePrice, steps, 1 + 0.01 / iv);
  const quote = (
    { kind, strike, shortStrike = null, games },
    withGreeks = true
  ) => {
    const option = { kind, strike, shortStrike };
    const fair = price(option, games);
    const maxPayout = Math.max(
      optionPayoff(option, Math.max(1, sharePrice - games * maxShareChange)),
      optionPayoff(option, sharePrice + games * maxShareChange)
    );
    const prices = {
      ...option,
      ask: Math.ceil(fair * (1 + edge)),
      bid: Math.floor(fair * (1 - edge)),
      maxPayout
    };
    if (!withGreeks) return prices;
    const higher = up(option, games);
    const adjacent = other(option, games);
    return {
      ...prices,
      delta: atFloor ? higher - fair : (higher - adjacent) / 2,
      gamma: atFloor
        ? adjacent - 2 * higher + fair
        : higher - 2 * fair + adjacent,
      theta: price(option, games - 1) - fair,
      vega: moreVolatile(option, games) - fair
    };
  };
  return {
    sharePrice,
    volatility,
    iv,
    sampleSize: changes.length,
    edge,
    quote
  };
};

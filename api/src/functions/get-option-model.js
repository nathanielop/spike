import maxShareChange from '#src/constants/max-share-change.js';
import createOptionPricer from '#src/functions/create-option-pricer.js';
import getShortIronQuote from '#src/functions/get-short-iron-quote.js';
import optionPayoff from '#src/functions/option-payoff.js';

export default (sharePrice, changes, leverage = 1) => {
  const maxMove = maxShareChange * leverage;
  const moves = [3, 4, 5, 6, 7, 9, 10, 14]
    .map(move => move * leverage)
    .concat(changes);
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
    {
      kind,
      strike,
      shortStrike = null,
      games,
      wingWidth = null,
      bodyRadius = null,
      isShort = false
    },
    withGreeks = true
  ) => {
    const option = { kind, strike, shortStrike, wingWidth, bodyRadius };
    const fair = price(option, games);
    const maxPayout =
      wingWidth ??
      Math.max(
        optionPayoff(option, Math.max(1, sharePrice - games * maxMove)),
        optionPayoff(option, sharePrice + games * maxMove)
      );
    const ask = Math.ceil(fair * (1 + edge));
    const bid = Math.floor(fair * (1 - edge));
    const long = { ...option, isShort: false, ask, bid, maxPayout };
    if (withGreeks) {
      const higher = up(option, games);
      const adjacent = other(option, games);
      long.delta = atFloor ? higher - fair : (higher - adjacent) / 2;
      long.gamma = atFloor
        ? adjacent - 2 * higher + fair
        : higher - 2 * fair + adjacent;
      long.theta = price(option, games - 1) - fair;
      long.vega = moreVolatile(option, games) - fair;
    }
    return isShort ? getShortIronQuote(long) : long;
  };
  return {
    sharePrice,
    maxMove,
    volatility,
    iv,
    sampleSize: changes.length,
    edge,
    quote
  };
};

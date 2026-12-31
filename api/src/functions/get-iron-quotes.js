import getShortIronQuote from '#src/functions/get-short-iron-quote.js';

export default (
  { sharePrice, quote, maxMove },
  games,
  chainStep,
  withGreeks
) => {
  const limit = games * maxMove;
  const step = Math.min(chainStep, Math.floor((sharePrice + limit - 2) / 4));
  const contracts = [];
  for (const bodyRadius of [0, step, step * 2]) {
    for (const wingWidth of [step, step * 2, step * 3]) {
      const center = Math.max(sharePrice, 2 + wingWidth + bodyRadius);
      for (const offset of [-2, -1, 0, 1, 2]) {
        const strike = center + offset * step;
        if (
          strike - wingWidth - bodyRadius <= 1 ||
          Math.abs(strike - sharePrice) + wingWidth + bodyRadius > limit
        ) {
          continue;
        }
        const long = quote(
          {
            kind: bodyRadius ? 'ironCondor' : 'ironButterfly',
            strike,
            wingWidth,
            bodyRadius,
            games
          },
          withGreeks
        );
        if (long.bid <= 0 || long.ask >= wingWidth) continue;
        contracts.push(long, getShortIronQuote(long));
      }
    }
  }
  return contracts;
};

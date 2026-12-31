import getIronQuotes from '#src/functions/get-iron-quotes.js';

export default (model, games, withGreeks = true) => {
  const { sharePrice, volatility, quote, maxMove } = model;
  const step = Math.max(3, Math.round((volatility * Math.sqrt(games)) / 2));
  const chain = [];
  for (const side of ['call', 'put']) {
    for (const offset of [-2, -1, 0, 1, 2]) {
      const strike = sharePrice + offset * step;
      if (strike < 1 || (side === 'put' && strike === 1)) continue;
      for (const width of [0, 1, 2, 3]) {
        const shortStrike = width
          ? strike + (side === 'call' ? 1 : -1) * width * step
          : null;
        if (
          shortStrike != null &&
          (shortStrike <= 1 ||
            Math.abs(shortStrike - sharePrice) > games * maxMove)
        ) {
          continue;
        }
        const kind = width ? side + 'Spread' : side;
        const contract = quote(
          { kind, strike, shortStrike, games },
          withGreeks
        );
        if (contract.bid > 0 && contract.ask < contract.maxPayout) {
          chain.push(contract);
        }
      }
    }
  }
  return chain.concat(getIronQuotes(model, games, step, withGreeks));
};

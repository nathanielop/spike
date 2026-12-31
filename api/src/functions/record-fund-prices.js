import shareScale from '#src/constants/share-scale.js';
import getFundPrices from '#src/functions/get-fund-prices.js';

export default async (tx, gameId, ratings) => {
  const portfolios = await tx('fundPortfolios').pluck('symbol');
  const holdings = await tx('fundHoldings').select(
    'symbol',
    'playerId',
    'microsPerShare'
  );
  const baskets = Object.fromEntries(
    portfolios.map(symbol => [
      symbol,
      holdings.filter(row => row.symbol === symbol)
    ])
  );
  const latest = await tx('fundPrices')
    .distinctOn('symbol')
    .orderBy('symbol')
    .orderBy('id', 'desc')
    .select('symbol', 'level');
  const levels = new Map(portfolios.map(symbol => [symbol, 100 * shareScale]));
  for (const row of latest) levels.set(row.symbol, Number(row.level));
  const prices = getFundPrices(
    baskets,
    levels,
    ratings.map(r => r.snapshot)
  );
  if (prices.length) {
    await tx('fundPrices').insert(prices.map(price => ({ ...price, gameId })));
  }
  await tx('fundPortfolios').increment('revision', 1);
  return new Map(prices.map(row => [row.symbol, row.price]));
};

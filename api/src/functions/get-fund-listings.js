import getFundTotal from '#src/functions/get-fund-total.js';
import getShareCandles from '#src/functions/get-share-candles.js';
import loadFundMarkets from '#src/functions/load-fund-markets.js';

export default async (tx, ownerId) => {
  const markets = await loadFundMarkets(tx);
  const held = await tx('shareTrades')
    .where({ ownerId })
    .whereNotNull('fundSymbol')
    .select('fundSymbol')
    .sum('shares as shares')
    .groupBy('fundSymbol');
  const daily = await getShareCandles(tx, 'day', true)
    .select('symbol')
    .groupBy('symbol');
  return [...markets.values()].map(fund => {
    const shares = Number(
      held.find(row => row.fundSymbol === fund.symbol)?.shares ?? 0
    );
    return {
      ...fund,
      shares,
      holdingValue: getFundTotal(fund, -shares),
      history: daily
        .filter(row => row.symbol === fund.symbol)
        .slice(0, 30)
        .reverse()
    };
  });
};

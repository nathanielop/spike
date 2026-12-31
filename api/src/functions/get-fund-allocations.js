import funds from '#src/constants/funds.js';
import shareScale from '#src/constants/share-scale.js';
import allocateFund from '#src/functions/allocate-fund.js';

export default (baskets, levels, prices) => {
  const allocations = {};
  for (const [symbol, { benchmark, leverage = 1 }] of Object.entries(funds)) {
    const level = levels.get(symbol) ?? 100 * shareScale;
    allocations[symbol] = allocateFund(
      baskets[benchmark ?? symbol],
      level * leverage,
      prices
    );
  }
  return allocations;
};

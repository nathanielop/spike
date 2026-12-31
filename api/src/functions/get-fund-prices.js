import funds from '#src/constants/funds.js';
import maxShareChange from '#src/constants/max-share-change.js';
import shareScale from '#src/constants/share-scale.js';

export default (baskets, levels, snapshots) => {
  const moves = new Map(
    snapshots.map(row => [row.playerId, row.price - row.previousPrice])
  );
  const prices = [];
  for (const [symbol, members] of Object.entries(baskets)) {
    if (!members.length && !levels.has(symbol)) continue;
    const prior = levels.get(symbol) ?? 100 * shareScale;
    const movement = members.reduce(
      (sum, { playerId, microsPerShare }) =>
        sum + microsPerShare * (moves.get(playerId) ?? 0),
      0
    );
    const limit = (funds[symbol].leverage ?? 1) * maxShareChange * shareScale;
    const level = Math.max(
      shareScale,
      prior + Math.max(-limit, Math.min(limit, movement))
    );
    levels.set(symbol, level);
    prices.push({
      symbol,
      level,
      price: Math.round(level / shareScale),
      previousPrice: Math.round(prior / shareScale)
    });
  }
  return prices;
};

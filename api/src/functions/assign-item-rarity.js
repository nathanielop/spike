import { randomInt } from 'node:crypto';

export default (items, { legendaryCount = 0, draw = randomInt } = {}) => {
  const ranked = items.map(item => {
    const roll = draw(100);
    const [common, uncommon, rare] =
      item.price < 1000
        ? [75, 95, 99]
        : item.price < 2500
          ? [40, 80, 96]
          : item.price < 5000
            ? [12, 50, 85]
            : [3, 20, 66];
    const rarity =
      roll < common
        ? 'common'
        : roll < uncommon
          ? 'uncommon'
          : roll < rare
            ? 'rare'
            : 'epic';
    return { ...item, rarity };
  });
  const candidates = ranked.filter(
    ({ price, isForSale, limitedTo, sold = 0 }) =>
      isForSale &&
      price > 0 &&
      sold < 3 &&
      (limitedTo == null || (limitedTo <= 3 && limitedTo > sold))
  );
  for (let i = 0; i < legendaryCount && candidates.length; i++) {
    const weights = candidates.map(item => Math.min(item.price, 15000));
    let roll = draw(weights.reduce((sum, weight) => sum + weight, 0));
    const index = weights.findIndex(weight => (roll -= weight) < 0);
    const [item] = candidates.splice(index, 1);
    item.rarity = 'legendary';
    const sold = item.sold ?? 0;
    item.limitedTo ??= sold + 1 + draw(3 - sold);
  }
  return ranked;
};

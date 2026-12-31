import levels from '#src/constants/share-demand-levels.js';

export default (gamePrice, outstanding, shares) => {
  const quantity = Math.abs(shares);
  const upper = Math.max(outstanding, outstanding + shares);
  return levels.reduce(
    (total, threshold) =>
      total + Math.max(0, Math.min(quantity, upper - threshold + 1)),
    gamePrice * quantity
  );
};

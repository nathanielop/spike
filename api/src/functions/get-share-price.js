import maxShareChange from '#src/constants/max-share-change.js';

export default ({ price, elo, eloChange, won }) => {
  const direction = won ? 1 : -1;
  const target = 100 + (elo - 250) / 6;
  const correction = Math.max(-4, Math.min(4, (target - price) / 10));
  const move = Math.round((eloChange / 6 + correction) * direction);
  const movement = Math.max(1, Math.min(maxShareChange, move));
  return Math.max(1, price + direction * movement);
};

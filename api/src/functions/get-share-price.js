import maxShareChange from '#src/constants/max-share-change.js';
import getRatingTarget from '#src/functions/get-rating-target.js';

export default ({ price, elo, eloChange, won, creditIndex }) => {
  const direction = won ? 1 : -1;
  const target = getRatingTarget(elo, creditIndex);
  const correction = Math.max(-4, Math.min(4, (target - price) / 10));
  const move = Math.round((eloChange / 6 + correction) * direction);
  const movement = Math.max(1, Math.min(maxShareChange, move));
  return Math.max(1, price + direction * movement);
};

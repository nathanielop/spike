import { randomInt } from 'node:crypto';

import rules from '#src/constants/casino.js';

export default (amount, draw = randomInt) => {
  const path = Array.from({ length: 8 }, () => draw(2));
  const slot = path.reduce((sum, step) => sum + step, 0);
  const payout = Math.round(amount * rules.plinko[slot]);
  return { details: { path, slot }, payout };
};

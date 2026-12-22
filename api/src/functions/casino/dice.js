import { randomInt } from 'node:crypto';

import rules from '#src/constants/casino.js';
import PublicError from '#src/constants/public-error.js';

export default (amount, choice, risk, draw = randomInt) => {
  if (!['under', 'seven', 'over'].includes(choice)) {
    throw new PublicError('Choose low, exactly 7, or high.');
  }
  if (!Number.isInteger(risk) || risk < 0 || risk >= rules.dice.length) {
    throw new PublicError('Choose a valid dice risk level.');
  }
  const dice = [draw(1, 7), draw(1, 7)];
  const sum = dice[0] + dice[1];
  const won =
    choice === 'seven'
      ? sum === 7
      : choice === 'under'
        ? sum < 7 - risk
        : sum > 7 + risk;
  const multiplier = choice === 'seven' ? rules.seven : rules.dice[risk];
  const payout = won ? Math.round(amount * multiplier) : 0;
  return { details: { dice, choice, risk, multiplier }, payout };
};

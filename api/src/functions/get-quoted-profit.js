import PublicError from '#src/constants/public-error.js';

export default ({ amount, odds, isBoosted, limits }) => {
  if (amount > limits.maxStake) {
    throw new PublicError(`The maximum stake is ${limits.maxStake} credits.`);
  }
  if (isBoosted && !limits.boostAvailable) {
    throw new PublicError('You already used your weekly boost.');
  }
  const profit = Math.round(amount * (1 / odds - 1));
  if (profit < 1) {
    throw new PublicError('Choose a stake that pays at least one credit.');
  }
  if (profit > limits.maxProfit) {
    throw new PublicError(
      'Lower your stake to fit the maximum profit per bet.'
    );
  }
  const bonus = isBoosted
    ? Math.min(
        limits.maxBoost,
        Math.round((profit * limits.boostPercent) / 100)
      )
    : 0;
  if (isBoosted && !bonus) {
    throw new PublicError('Increase your stake to earn a boost.');
  }
  if (profit + bonus > limits.remainingProfit) {
    throw new PublicError('This bet would exceed your seasonal profit limit.');
  }
  return profit + bonus;
};

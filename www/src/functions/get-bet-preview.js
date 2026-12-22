import formatNumber from '#src/functions/format-number.js';

export default ({ amount, odds, credits, limits, isBoosted }) => {
  const payout = stake => {
    const baseProfit = Math.round(stake * (1 / odds - 1));
    const boost = isBoosted
      ? Math.min(
          limits.maxBoost,
          Math.round((baseProfit * limits.boostPercent) / 100)
        )
      : 0;
    return { baseProfit, boost, profit: baseProfit + boost };
  };

  let low = 0;
  let high = Math.min(credits, limits.maxStake);
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const { baseProfit, profit } = payout(mid);
    if (baseProfit <= limits.maxProfit && profit <= limits.remainingProfit) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }

  const maximum = payout(low);
  const maxStake =
    maximum.baseProfit > 0 &&
    (!isBoosted || (limits.boostAvailable && maximum.boost > 0))
      ? low
      : 0;
  const { baseProfit, boost, profit } = payout(amount);
  let reason;
  if (!credits) reason = 'You have no credits available.';
  else if (!limits.remainingProfit) {
    reason = 'You’ve reached the season profit limit, including pending bets.';
  } else if (isBoosted && !limits.boostAvailable) {
    reason = 'Your weekly boost is no longer available.';
  } else if (isBoosted && !maxStake) {
    reason = 'No boosted stake fits your limits. Try turning off the boost.';
  } else if (!maxStake) {
    reason = 'No stake fits your balance and profit limits for this team.';
  } else if (!Number.isSafeInteger(amount) || amount < 0) {
    reason = 'Enter a whole number of credits.';
  } else if (amount > maxStake) {
    reason = `Your maximum stake for this pick is ${formatNumber(maxStake)} cr.`;
  } else if (amount && !profit) {
    reason = 'This stake rounds to zero profit. Try a larger stake.';
  } else if (isBoosted && amount && !boost) {
    reason = 'This boost adds no credits. Turn it off or increase the stake.';
  }

  return {
    maxStake,
    baseProfit,
    boost,
    profit,
    reason,
    canPlace: amount > 0 && !reason
  };
};

import guaranteedPayoutLimit from '#src/constants/guaranteed-payout-limit.js';

export default (bet, winningPool, losingPool) => {
  if (bet.quotedProfit != null) return bet.amount + bet.quotedProfit;
  const poolShare =
    winningPool > 0 ? Math.floor(losingPool * (bet.amount / winningPool)) : 0;
  const minimum = Math.min(
    Math.round(bet.amount * (bet.payRate - 1)),
    guaranteedPayoutLimit
  );
  return bet.amount + Math.max(poolShare, minimum);
};

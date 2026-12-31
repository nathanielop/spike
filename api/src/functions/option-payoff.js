export default ({ kind, strike, shortStrike }, price) => {
  const call = kind === 'call' || kind === 'callSpread';
  const payoff = Math.max(0, call ? price - strike : strike - price);
  return shortStrike == null
    ? payoff
    : Math.min(payoff, Math.abs(shortStrike - strike));
};

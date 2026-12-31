export default (
  { kind, strike, shortStrike, wingWidth, bodyRadius, isShort },
  price
) => {
  if (wingWidth != null) {
    const tails = Math.min(
      wingWidth,
      Math.max(0, Math.abs(price - strike) - bodyRadius)
    );
    return isShort ? wingWidth - tails : tails;
  }
  const call = kind === 'call' || kind === 'callSpread';
  const payoff = Math.max(0, call ? price - strike : strike - price);
  return shortStrike == null
    ? payoff
    : Math.min(payoff, Math.abs(shortStrike - strike));
};

import getOptionLegs from '#src/functions/get-option-legs.js';

export default (quote, quantity) => {
  const { strike, ask, wingWidth, bodyRadius, isShort } = quote;
  const legs = getOptionLegs(quote);
  const premium = isShort ? wingWidth - ask : ask;
  const breakEvens =
    wingWidth == null
      ? [strike + (legs[0].side === 'call' ? premium : -premium)]
      : [strike - bodyRadius - premium, strike + bodyRadius + premium];
  const profit = price =>
    quantity *
    legs.reduce(
      (net, leg) => {
        const difference =
          leg.side === 'call' ? price - leg.strike : leg.strike - price;
        return net + leg.sign * Math.max(0, difference);
      },
      isShort ? premium : -premium
    );
  return { legs, premium, breakEvens, profit };
};

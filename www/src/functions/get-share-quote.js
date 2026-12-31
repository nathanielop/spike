export default ({ listing, demandLevels, credits, quantity, buying }) => {
  const {
    gamePrice = listing.sharePrice,
    outstanding = 0,
    housePremium = 0,
    shares,
    symbol
  } = listing;
  const base = gamePrice + housePremium;
  const size = Math.min(
    2147483647,
    buying ? Math.floor(credits / base) : shares
  );
  const premium = (held, change) => {
    const count = Math.abs(change);
    const upper = Math.max(held, held + change);
    return demandLevels.reduce(
      (sum, level) => sum + Math.min(count, Math.max(0, upper - level + 1)),
      0
    );
  };
  const value = count => {
    const change = buying ? count : -count;
    if (!symbol) return count * base + premium(outstanding, change);
    return listing.members.reduce((sum, member) => {
      const { pooledMicros, microsPerShare } = member;
      const demand =
        Math.ceil((pooledMicros + change * microsPerShare) / 1e6) -
        Math.ceil(pooledMicros / 1e6);
      return (
        sum +
        Math.abs(demand) * member.housePremium +
        premium(member.outstanding, demand)
      );
    }, count * base);
  };
  let maximum = buying ? 0 : size;
  let upper = size;
  while (upper > maximum) {
    const count = Math.ceil((maximum + upper) / 2);
    if (value(count) <= credits) maximum = count;
    else upper = count - 1;
  }
  const valid =
    Number.isInteger(quantity) && quantity >= 1 && quantity <= maximum;
  const after = outstanding + (buying ? quantity : -quantity);
  return {
    maximum,
    valid,
    total: valid ? value(quantity) : null,
    price: valid
      ? base +
        (symbol ? 0 : demandLevels.filter(level => after >= level).length)
      : null
  };
};

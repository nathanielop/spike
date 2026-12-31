export default ({ listing, demandLevels, credits, quantity, buying }) => {
  const { gamePrice, outstanding, shares } = listing;
  const size = Math.min(
    2147483647,
    buying ? Math.floor(credits / gamePrice) : shares
  );
  const value = count => {
    const last = buying ? outstanding + count : outstanding;
    return demandLevels.reduce(
      (sum, level) => sum + Math.min(count, Math.max(0, last - level + 1)),
      count * gamePrice
    );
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
      ? gamePrice + demandLevels.filter(level => after >= level).length
      : null
  };
};

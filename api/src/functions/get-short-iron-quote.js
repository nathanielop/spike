export default long => {
  const short = {
    ...long,
    isShort: true,
    ask: long.wingWidth - long.bid,
    bid: Math.max(0, long.wingWidth - long.ask)
  };
  if (long.delta != null) {
    for (const field of ['delta', 'gamma', 'theta', 'vega']) {
      short[field] = -long[field];
    }
  }
  return short;
};

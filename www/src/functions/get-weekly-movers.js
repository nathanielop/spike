export default (listings, start, end, showInactive) => {
  let played = false;
  const movers = [];
  for (const listing of listings) {
    const days = listing.history.filter(candle => {
      const time = Date.parse(candle.startedAt);
      return time >= start && time < end;
    });
    if (!days.length) continue;
    if (days.some(day => day.games > 0)) played = true;
    if (!showInactive && !listing.player.isActive) continue;
    const open = days[0].open;
    const close = days.at(-1).close;
    const change = close - open;
    if (!change) continue;
    movers.push({ listing, open, close, change, rate: change / open });
  }
  if (!played) return [];
  return movers
    .sort(
      (a, b) =>
        Math.abs(b.rate) - Math.abs(a.rate) ||
        Math.abs(b.change) - Math.abs(a.change) ||
        a.listing.player.name.localeCompare(b.listing.player.name)
    )
    .slice(0, 5);
};

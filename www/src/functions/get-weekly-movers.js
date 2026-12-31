import getWeeklyChange from '#src/functions/get-weekly-change.js';

export default (listings, start, end, showInactive) => {
  let played = false;
  const movers = [];
  for (const listing of listings) {
    const weekly = getWeeklyChange(listing.history, start, end);
    if (weekly.played) played = true;
    if (listing.player && !showInactive && !listing.player.isActive) continue;
    if (listing.symbol && listing.isActive === false) continue;
    const { open, close, change, rate } = weekly;
    if (!change) continue;
    movers.push({ listing, open, close, change, rate });
  }
  if (!played) return [];
  return movers
    .sort(
      (a, b) =>
        Math.abs(b.rate) - Math.abs(a.rate) ||
        Math.abs(b.change) - Math.abs(a.change) ||
        (a.listing.player ?? a.listing).name.localeCompare(
          (b.listing.player ?? b.listing).name
        )
    )
    .slice(0, 5);
};

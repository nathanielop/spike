import getWeeklyChange from '#src/functions/get-weekly-change.js';
import matchesMarketSearch from '#src/functions/matches-market-search.js';

export default (
  listings,
  { owned, showInactive, term, field, descending, start, end }
) => {
  const search = term.trim().toUpperCase().replace(/^\$/, '');
  const direction = descending ? -1 : 1;
  return listings
    .filter(
      row =>
        (owned
          ? row.shares > 0
          : row.symbol || row.player.isActive || showInactive) &&
        (!search || matchesMarketSearch(row, term))
    )
    .map(listing => {
      const { rate } = getWeeklyChange(listing.history, start, end);
      return { ...listing, weekChange: rate };
    })
    .sort((a, b) => {
      if (search) {
        const exact =
          Number((b.symbol ?? b.ticker) === search) -
          Number((a.symbol ?? a.ticker) === search);
        if (exact) return exact;
      }
      const first = a.player ?? a;
      const second = b.player ?? b;
      const name = first.name.localeCompare(second.name);
      if (field === 'price') {
        return direction * (first.sharePrice - second.sharePrice) || name;
      }
      if (field === 'change') {
        return direction * (a.weekChange - b.weekChange) || name;
      }
      if (field === 'value') {
        return direction * (a.holdingValue - b.holdingValue) || name;
      }
      return direction * name;
    });
};

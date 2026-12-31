export default (
  listings,
  { owned, showInactive, term, field, descending, start, end }
) => {
  const search = term.trim().toLowerCase();
  const direction = descending ? -1 : 1;
  return listings
    .filter(
      ({ player, shares }) =>
        (owned ? shares > 0 : player.isActive || showInactive) &&
        player.name.toLowerCase().includes(search)
    )
    .map(listing => {
      const last = listing.history.at(-1);
      const time = Date.parse(last?.startedAt);
      const dayChange =
        time >= start && time < end ? (last.close - last.open) / last.open : 0;
      return { ...listing, dayChange };
    })
    .sort((a, b) => {
      const name = a.player.name.localeCompare(b.player.name);
      if (field === 'price') {
        return direction * (a.player.sharePrice - b.player.sharePrice) || name;
      }
      if (field === 'change') {
        return direction * (a.dayChange - b.dayChange) || name;
      }
      if (field === 'value') {
        return direction * (a.holdingValue - b.holdingValue) || name;
      }
      return direction * name;
    });
};

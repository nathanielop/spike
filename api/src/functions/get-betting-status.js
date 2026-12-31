import getPlayerRank from '#src/functions/get-player-rank.js';

export default async ({ load, playerId, series, now }) => {
  if (series.modifier) return 'Betting is unavailable for this format.';
  const seriesId = series.id;
  if (
    series.completedAt ||
    series.createdAt < now.getTime() - 300000 ||
    (await load
      .tx('games')
      .where({ seriesId })
      .whereNotNull('completedAt')
      .first())
  ) {
    return 'Betting is closed for this series.';
  }
  if (playerId) {
    const existing = await load
      .tx('bets')
      .join('seriesTeams', 'seriesTeams.id', 'bets.seriesTeamId')
      .where({ seriesId, playerId })
      .first();
    if (existing) return 'You already placed a bet on this series.';
  }
  const ids = await load
    .tx('seriesTeamMembers')
    .join('seriesTeams', 'seriesTeams.id', 'seriesTeamMembers.seriesTeamId')
    .where({ seriesId })
    .pluck('playerId');
  const ranks = await Promise.all(
    ids.map(id => getPlayerRank({ load, playerId: id }))
  );
  if (ids.length !== 4 || !ranks.every(Boolean)) {
    return 'All four players must be ranked for betting.';
  }
  return 'open';
};

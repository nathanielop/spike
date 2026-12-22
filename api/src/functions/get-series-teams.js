import getSeriesOdds from '#src/functions/get-series-odds.js';
import groupBy from '#src/functions/group-by.js';

export default async (load, series) => {
  const players = await load.tx
    .select('players.id', 'players.elo', 'seriesTeams.id as seriesTeamId')
    .from('players')
    .join('seriesTeamMembers', 'seriesTeamMembers.playerId', 'players.id')
    .join('seriesTeams', 'seriesTeams.id', 'seriesTeamMembers.seriesTeamId')
    .where({ seriesId: series.id })
    .orderBy('players.name');

  const byTeamId = groupBy(players, 'seriesTeamId');
  const orderedTeamIds = Object.keys(byTeamId).sort();
  const odds = getSeriesOdds(
    series.bestOf,
    ...orderedTeamIds.map(id => byTeamId[id])
  );

  return orderedTeamIds.map((id, index) => ({
    id,
    players: byTeamId[id],
    odds: odds[index]
  }));
};

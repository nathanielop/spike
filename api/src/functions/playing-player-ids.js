export default tx =>
  tx('seriesTeamMembers as m')
    .join('seriesTeams as t', 't.id', 'm.seriesTeamId')
    .join('series as s', 's.id', 't.seriesId')
    .whereNull('s.completedAt')
    .select('m.playerId');

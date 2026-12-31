import createLoad from '#src/functions/create-load.js';
import getSeriesBetLink from '#src/functions/get-series-bet-link.js';
import getSeriesTeams from '#src/functions/get-series-teams.js';

export default async (tx, lobby) => {
  if (lobby.status !== 'started' || !lobby.seriesId) return;
  const load = createLoad({ tx });
  const series = await load('series', lobby.seriesId);
  if (!series) return;
  const odds =
    lobby.startOdds ??
    (await getSeriesTeams(load, series)).map(team => team.odds);
  const link = await getSeriesBetLink(load, series);
  return {
    active: !series.completedAt,
    percentages: odds.map(odds => Math.round(odds * 100) + '%'),
    link
  };
};

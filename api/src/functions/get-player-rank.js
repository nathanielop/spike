import ranks from '#src/constants/ranks.js';

const minimumSeries = 25;

// Player IDs who are excluded from the minimum series requirement
const excludedPlayerIds = ['LX26XGOaW0TB'];

export default async ({ load, playerId, seriesCount, elo }) => {
  const isExempt = excludedPlayerIds.includes(playerId);
  if (seriesCount == null && !isExempt) {
    const [{ count }] = await load.tx
      .count()
      .from('series')
      .whereExists(query =>
        query
          .select()
          .from('seriesTeams')
          .join(
            'seriesTeamMembers',
            'seriesTeamMembers.seriesTeamId',
            'seriesTeams.id'
          )
          .whereColumn('seriesTeams.seriesId', 'series.id')
          .where('seriesTeamMembers.playerId', playerId)
      );

    seriesCount = count;
  }

  if (!isExempt && seriesCount < minimumSeries) return;

  elo ??= (await load('players', playerId)).elo;
  const [rank] = /** @type {[string, number[]]} */ (
    Object.entries(ranks).find(
      ([, [min, max]]) => elo >= min && (!max || elo <= max)
    )
  );
  return rank;
};

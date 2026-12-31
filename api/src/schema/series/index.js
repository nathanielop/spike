import createDbType from '#src/functions/create-db-type.js';
import bettingLimits from '#src/schema/series/betting-limits.js';
import bettingStatus from '#src/schema/series/betting-status.js';
import games from '#src/schema/series/games.js';
import pointMarket from '#src/schema/series/point-market.js';
import teamRecords from '#src/schema/series/team-records.js';
import teams from '#src/schema/series/teams.js';

export default createDbType({
  table: 'series',
  local: {
    bestOf: 'format',
    completedAt: { nullable: 'datetime' },
    modifier: { nullable: 'modifier' }
  },
  references: {
    season: 'season'
  },
  fields: {
    bettingLimits,
    bettingStatus,
    games,
    pointMarket,
    teamRecords,
    teams
  }
});

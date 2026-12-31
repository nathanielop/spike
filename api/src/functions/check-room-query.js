import PublicError from '#src/constants/public-error.js';

const roomActions = new Set([
  'completeGame',
  'createGame',
  'createSeriesAndGame',
  'deleteGame'
]);

const roomFields = new Set([
  ...roomActions,
  'activeGames',
  'createdGame',
  'createdSeries',
  'currentGrant',
  'currentSeason',
  'players',
  'series',
  'unlockMatchRoom'
]);

const matchFields = new Set([
  'activeBounties',
  'attributes',
  'avatarUrl',
  'bestOf',
  'completedAt',
  'createdAt',
  'endsAt',
  'games',
  'headToHeadWins',
  'id',
  'isEquipped',
  'item',
  'items',
  'losses',
  'lossStreak',
  'losingTeamScore',
  'name',
  'nickname',
  'players',
  'rank',
  'rosterRecord',
  'season',
  'series',
  'teamId',
  'teamRecords',
  'teams',
  'type',
  'winningTeamId',
  'winningTeamScore',
  'wins',
  'winStreak'
]);

const checkRoomQuery = (query = {}, fields = roomFields) => {
  for (const [alias, selection] of Object.entries(query)) {
    if (alias === '$' || (alias === '_' && typeof selection === 'string')) {
      continue;
    }
    const field = selection._ ?? alias;
    if (field === '_type') continue;
    if (!fields.has(field)) {
      throw new PublicError('Unlock the match room to access your account.');
    }
    if (field === 'currentGrant') {
      checkRoomQuery(
        selection,
        new Set(['id', 'isRoomLocked', 'hasRoomPasscode', 'player'])
      );
    } else if (roomActions.has(field)) {
      checkRoomQuery(
        selection,
        new Set(['createdGame', 'createdSeries', 'series'])
      );
    } else if (field !== 'player') {
      checkRoomQuery(selection, matchFields);
    }
  }
};

export default checkRoomQuery;

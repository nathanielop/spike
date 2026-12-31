import { randomUUID } from 'node:crypto';

import PublicError from '#src/constants/public-error.js';
import createId from '#src/functions/create-id.js';
import createLoad from '#src/functions/create-load.js';
import getSeriesTeams from '#src/functions/get-series-teams.js';
import createSeriesAndGame from '#src/schema/root/create-series-and-game.js';

const startGame = async (tx, lobbyId, playerIds) => {
  const load = createLoad({ tx });
  const bestOf = 3;
  const { createdSeries } = await createSeriesAndGame.resolve({
    context: { load, player: { isAdmin: true }, shouldNotify: false },
    input: { bestOf, players: playerIds.map(id => ({ id, team: null })) }
  });
  const teams = await getSeriesTeams(load, { ...createdSeries, bestOf });
  for (const [team, { players }] of teams.entries()) {
    await tx('quickGameMembers')
      .where({ lobbyId })
      .whereIn(
        'playerId',
        players.map(p => p.id)
      )
      .update({ team });
  }
  return {
    status: 'started',
    seriesId: createdSeries.id,
    startOdds: teams.map(team => team.odds)
  };
};

export default async ({ tx, event, player }) => {
  const { teamId, channelId, userId, action } = event;
  if (
    !['join', 'leave'].includes(action) ||
    !teamId ||
    !channelId ||
    !userId ||
    !player?.id
  ) {
    throw new PublicError('Invalid quick game request.');
  }

  await tx.raw('select pg_advisory_xact_lock(hashtextextended(?, 0))', [
    `quick-game:${teamId}:${channelId}`
  ]);
  const now = new Date();
  const createdAt = new Date(event.createdAt);
  const expiresAt = new Date(createdAt.getTime() + 30 * 60 * 1000);
  if (!(expiresAt > now)) {
    throw new PublicError('This quick game request expired. Try /qg again.');
  }

  let lobby = await tx('quickGameLobbies')
    .where({ teamId, channelId, status: 'open' })
    .forUpdate()
    .first();
  if (lobby && lobby.expiresAt <= now) {
    await tx('quickGameLobbies')
      .where({ id: lobby.id })
      .update({ status: 'expired', dirty: true, announcementAt: null });
    lobby = null;
  }
  if (event.lobbyId != null && lobby?.id !== event.lobbyId) {
    throw new PublicError(
      'This quick game is closed. Use /qg to join the next one.'
    );
  }
  if (!lobby) {
    if (action === 'leave') {
      throw new PublicError('There is no open quick game in this channel.');
    }
    [lobby] = await tx('quickGameLobbies')
      .insert({
        id: createId(),
        teamId,
        channelId,
        status: 'open',
        createdAt,
        expiresAt,
        dirty: true
      })
      .returning('*');
  }

  const lobbyId = lobby.id;
  const members = await tx('quickGameMembers').where({ lobbyId });
  const playerId = player.id;
  let changes = {};
  if (action === 'leave') {
    const removed = await tx('quickGameMembers')
      .where({ lobbyId, playerId, slackUserId: userId })
      .delete();
    if (!removed) throw new PublicError('You are not in this quick game.');
    if (members.length === 1) {
      changes.status = 'empty';
      changes.announcementAt = null;
    }
  } else {
    if (
      members.some(m => m.playerId === playerId || m.slackUserId === userId)
    ) {
      throw new PublicError('You already joined this quick game.');
    }
    await tx('quickGameMembers').insert({
      lobbyId,
      playerId,
      slackUserId: userId,
      createdAt
    });
    if (members.length === 3) {
      changes = await startGame(tx, lobbyId, [
        ...members.map(m => m.playerId),
        playerId
      ]);
    }
    changes.announcementAt =
      changes.status === 'started'
        ? now
        : new Date(createdAt.getTime() + 10 * 60 * 1000);
    changes.announcementId = randomUUID();
    changes.announcementAttempts = 0;
  }
  const [updated] = await tx('quickGameLobbies')
    .where({ id: lobbyId })
    .update({ ...changes, dirty: true })
    .returning('*');
  return updated;
};

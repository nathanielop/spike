import config from '#src/config.js';
import getLobbyStart from '#src/slack/get-lobby-start.js';
import publishLobby from '#src/slack/publish-lobby.js';

export default async tx => {
  const now = new Date();
  const lobby = await tx('quickGameLobbies')
    .where({ dirty: true, teamId: config.slack.teamId })
    .where(q => q.whereNull('retryAt').orWhere('retryAt', '<=', now))
    .orderBy('createdAt')
    .forUpdate()
    .skipLocked()
    .first();
  if (!lobby) return false;
  const players = await tx('quickGameMembers')
    .join('players', 'players.id', 'quickGameMembers.playerId')
    .where({ lobbyId: lobby.id })
    .select(
      'players.id',
      'players.name',
      'quickGameMembers.slackUserId',
      'quickGameMembers.team'
    )
    .orderBy('quickGameMembers.createdAt');
  const row = tx('quickGameLobbies').where({ id: lobby.id });
  try {
    const start = await getLobbyStart(tx, lobby);
    const messageTs = await publishLobby({ lobby, players, start });
    await row.update({ messageTs, dirty: false, retryAt: null, attempts: 0 });
  } catch (error) {
    globalThis.console.error('Quick game roster sync failed', lobby.id);
    await row.update({
      attempts: lobby.attempts + 1,
      retryAt: new Date(Date.now() + 1000 * Math.min(300, 2 ** lobby.attempts))
    });
  }
  return true;
};

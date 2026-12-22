import config from '#src/config.js';
import db from '#src/constants/db.js';
import processEvent from '#src/slack/process-event.js';
import syncLobby from '#src/slack/sync-lobby.js';

export default async () => {
  const now = new Date();
  const teamId = config.slack.teamId;
  await db('quickGameLobbies')
    .where({ teamId, status: 'open' })
    .where('expiresAt', '<=', now)
    .update({ status: 'expired', dirty: true, retryAt: null });
  const processed = await db.transaction(processEvent);
  const synced = await db.transaction(syncLobby);
  return processed || synced;
};

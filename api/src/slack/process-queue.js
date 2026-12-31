import config from '#src/config.js';
import database from '#src/constants/db.js';
import announceLobby from '#src/slack/announce-lobby.js';
import processEvent from '#src/slack/process-event.js';
import syncLobby from '#src/slack/sync-lobby.js';

export default async (db = database) => {
  const now = new Date();
  const teamId = config.slack.teamId;
  await db('quickGameLobbies')
    .where({ teamId, status: 'open' })
    .where('expiresAt', '<=', now)
    .update({
      status: 'expired',
      dirty: true,
      retryAt: null,
      announcementAt: null
    });
  const processed = await db.transaction(processEvent);
  const synced = await db.transaction(syncLobby);
  const announced = await db.transaction(announceLobby);
  return processed || synced || announced;
};

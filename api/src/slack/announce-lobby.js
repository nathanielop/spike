import config from '#src/config.js';
import call from '#src/slack/call.js';
import getLobbyStart from '#src/slack/get-lobby-start.js';

const getMessage = async (tx, lobby) => {
  const members = await tx('quickGameMembers')
    .where({ lobbyId: lobby.id })
    .orderBy(['team', 'createdAt', 'slackUserId'])
    .select('team', 'slackUserId');
  if (lobby.status === 'open') {
    if (
      lobby.expiresAt <= Date.now() ||
      !members.length ||
      members.length >= 4
    ) {
      return;
    }
    const remaining = 4 - members.length;
    return `Need ${remaining} player${remaining === 1 ? '' : 's'}`;
  }
  if (lobby.status !== 'started' || members.length !== 4 || !lobby.seriesId) {
    return;
  }
  const start = await getLobbyStart(tx, lobby);
  if (!start?.active) return;
  const sides = start.percentages.map((odds, team) => {
    const mentions = members
      .filter(m => m.team === team)
      .map(m => `<@${m.slackUserId}>`)
      .join(' + ');
    return `${mentions} (${odds})`;
  });
  const { link } = start;
  const bet = link ? `\n<${link.linkUrl}|${link.linkText}>` : '';
  return `Match started! ${sides.join(' vs. ')}${bet}`;
};

export default async tx => {
  const lobby = await tx('quickGameLobbies as l')
    .where('l.teamId', config.slack.teamId)
    .where('l.announcementAt', '<=', new Date())
    .where(q =>
      q
        .where('l.status', 'started')
        .orWhereNotExists(
          tx('quickGameEvents as e')
            .whereColumn('e.teamId', 'l.teamId')
            .whereColumn('e.channelId', 'l.channelId')
            .whereNull('e.processedAt')
            .whereIn('e.action', ['join', 'leave'])
        )
    )
    .orderBy('l.announcementAt')
    .forUpdate()
    .skipLocked()
    .first();
  if (!lobby) return false;
  const row = tx('quickGameLobbies').where({ id: lobby.id });
  const text = await getMessage(tx, lobby);
  if (text) {
    try {
      await call('chat.postMessage', {
        channel: lobby.channelId,
        client_msg_id: lobby.announcementId,
        text,
        mrkdwn: true,
        unfurl_links: false,
        unfurl_media: false
      });
    } catch (error) {
      globalThis.console.error('Quick game announcement failed', lobby.id);
      const delay = Math.max(
        error.retryAfter ?? 0,
        Math.min(300, 2 ** lobby.announcementAttempts)
      );
      await row.update({
        announcementAt: new Date(Date.now() + delay * 1000),
        announcementAttempts: lobby.announcementAttempts + 1
      });
      return true;
    }
  }
  await row.update({ announcementAt: null, announcementAttempts: 0 });
  return true;
};

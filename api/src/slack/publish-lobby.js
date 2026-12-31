import call from '#src/slack/call.js';
import lobbyMessage from '#src/slack/lobby-message.js';

export default async ({ lobby, players, start }) => {
  const { channelId, messageTs } = lobby;
  const payload = {
    channel: channelId,
    ...lobbyMessage({ lobby, players, start })
  };
  const result = messageTs
    ? await call('chat.update', { ...payload, ts: messageTs })
    : await call('chat.postMessage', {
        ...payload,
        unfurl_links: false,
        unfurl_media: false
      });
  if (typeof result.ts !== 'string' || !result.ts) {
    throw new Error('Slack did not return a message timestamp.');
  }
  return result.ts;
};

import call from '#src/slack/call.js';

export default ({ channelId, userId, message }) =>
  call('chat.postEphemeral', {
    channel: channelId,
    user: userId,
    text: message,
    mrkdwn: false
  });

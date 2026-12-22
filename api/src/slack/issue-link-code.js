import { createHash, randomBytes } from 'node:crypto';

import confirmedEmail from '#src/slack/confirmed-email.js';
import notifyPlayer from '#src/slack/notify-player.js';

export default async (tx, { teamId, channelId, userId }) => {
  const emailAddress = await confirmedEmail({ userId, teamId });
  const code = randomBytes(8).toString('hex');
  await tx('slackLinkCodes')
    .insert({
      teamId,
      userId,
      emailAddress,
      codeHash: createHash('sha256').update(code).digest('hex'),
      expiresAt: new Date(Date.now() + 600000)
    })
    .onConflict(['teamId', 'userId'])
    .merge();
  await notifyPlayer({
    channelId,
    userId,
    message: `Your JTSpike code is ${code}. Enter it with your Slack email in JTSpike Settings within 10 minutes. Keep this code private.`
  });
};

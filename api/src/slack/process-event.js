import config from '#src/config.js';
import PublicError from '#src/constants/public-error.js';
import applyEvent from '#src/slack/apply-event.js';
import issueLinkCode from '#src/slack/issue-link-code.js';
import lookupPlayer from '#src/slack/lookup-player.js';
import notifyPlayer from '#src/slack/notify-player.js';

export default async tx => {
  const now = new Date();
  const event = await tx('quickGameEvents')
    .where({ teamId: config.slack.teamId })
    .whereNull('processedAt')
    .orderBy('createdAt')
    .forUpdate()
    .first();
  if (!event || event.retryAt > now) return false;
  const row = tx('quickGameEvents').where({ id: event.id });
  try {
    if (now - event.createdAt > 5 * 60 * 1000) {
      throw new PublicError('This request timed out. Run /qg again.');
    }
    await tx.transaction(async trx => {
      if (event.action === 'link') return issueLinkCode(trx, event);
      const player = await lookupPlayer({
        tx: trx,
        userId: event.userId,
        teamId: event.teamId
      });
      await applyEvent({ tx: trx, event, player });
    });
  } catch (error) {
    const isPublic = error instanceof PublicError;
    if (!isPublic && event.attempts < 3) {
      await row.update({
        attempts: event.attempts + 1,
        retryAt: new Date(Date.now() + 1000 * 2 ** event.attempts)
      });
      return false;
    }
    if (!isPublic) {
      globalThis.console.error('Quick game event failed', event.id);
    }
    await notifyPlayer({
      channelId: event.channelId,
      userId: event.userId,
      message: isPublic
        ? error.message
        : 'Could not update the game. Please try /qg again.'
    }).catch(() =>
      globalThis.console.error('Quick game notification failed', event.id)
    );
  }
  await row.update({ processedAt: new Date() });
  return true;
};

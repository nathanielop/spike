import { createHash } from 'node:crypto';

import config from '#src/config.js';
import PublicError from '#src/constants/public-error.js';
import isEnabled from '#src/slack/is-enabled.js';

export default {
  type: 'root',
  input: {
    object: {
      emailAddress: 'string',
      code: { nullable: 'string' }
    }
  },
  resolve: async ({
    context: { player, load },
    input: { emailAddress, code }
  }) => {
    if (!player) throw new PublicError('Sign in to change your Slack email.');
    const playerId = player.id;
    const email = emailAddress.toLowerCase();
    if (!email) {
      await load.tx('slackAccounts').where({ playerId }).delete();
      return;
    }
    if (!isEnabled()) {
      throw new PublicError('Slack quick games are unavailable.');
    }
    if (!/^[^\s@]+@[^\s@]+$/.test(email)) {
      throw new PublicError('Enter the email address on your Slack profile.');
    }
    const teamId = config.slack.teamId;
    const codeHash = createHash('sha256')
      .update(code?.toLowerCase() ?? '')
      .digest('hex');
    try {
      await load.tx.transaction(async tx => {
        const [verified] = await tx('slackLinkCodes')
          .where({ teamId, emailAddress: email, codeHash })
          .where('expiresAt', '>', new Date())
          .delete()
          .returning('userId');
        if (!verified) {
          throw new PublicError(
            'Check the email and code, or run /qg link in Slack for a new code.'
          );
        }
        if (
          await tx('players')
            .whereNot({ id: playerId })
            .whereRaw('lower(??) = ?', ['emailAddress', email])
            .first('id')
        ) {
          throw new PublicError(
            'This email belongs to another JTSpike player.'
          );
        }
        await tx('slackAccounts')
          .insert({
            playerId,
            teamId,
            userId: verified.userId,
            emailAddress: email
          })
          .onConflict('playerId')
          .merge();
      });
    } catch (error) {
      if (error.code === '23505') {
        throw new PublicError(
          'This Slack account is already linked to another player.'
        );
      }
      throw error;
    }
  }
};

import PublicError from '#src/constants/public-error.js';
import isEnabled from '#src/slack/is-enabled.js';

export default {
  type: {
    object: { enabled: 'boolean', emailAddress: { nullable: 'string' } }
  },
  resolve: async ({ context: { player, load } }) => {
    if (!player) throw new PublicError('Sign in to view your Slack email.');
    const link = await load
      .tx('slackAccounts')
      .where({ playerId: player.id })
      .first('emailAddress');
    return { enabled: isEnabled(), emailAddress: link?.emailAddress ?? null };
  }
};

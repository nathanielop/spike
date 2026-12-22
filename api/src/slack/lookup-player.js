import config from '#src/config.js';
import PublicError from '#src/constants/public-error.js';
import confirmedEmail from '#src/slack/confirmed-email.js';

export default async ({ tx, userId, teamId }) => {
  const email = await confirmedEmail({ userId, teamId });
  const domain = email.split('@')[1];
  const approved = config.jtspike.allowedEmailDomains.some(
    value => value.trim().toLowerCase() === domain
  );
  const matches = await tx('players as p')
    .leftJoin('slackAccounts as s', 's.playerId', 'p.id')
    .select('p.id', 'p.name')
    .where('p.isActive', true)
    .where(query => {
      query.where({
        's.teamId': teamId,
        's.userId': userId,
        's.emailAddress': email
      });
      if (approved) {
        query.orWhere(primary =>
          primary
            .whereNull('s.playerId')
            .whereRaw('lower(??) = ?', ['p.emailAddress', email])
        );
      }
    })
    .limit(2);
  if (!matches.length) {
    throw new PublicError(
      'No active player matches your Slack account. If your emails differ, run /qg link and add your Slack email in JTSpike Settings.'
    );
  }
  if (matches.length !== 1) {
    throw new PublicError(
      'Multiple players match your Slack email. Ask your JTSpike admin to resolve this.'
    );
  }
  return matches[0];
};

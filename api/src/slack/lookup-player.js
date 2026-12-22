import config from '#src/config.js';
import PublicError from '#src/constants/public-error.js';
import call from '#src/slack/call.js';

export default async ({ tx, userId, teamId }) => {
  if (!teamId || teamId !== config.slack.teamId || !userId) {
    throw new PublicError('Use quick games in your JTSpike workspace.');
  }
  const { user } = await call('users.info', { user: userId }).catch(error => {
    if (error.code === 'user_not_found') {
      throw new PublicError('Slack could not find your workspace account.');
    }
    throw error;
  });
  if (
    user?.id !== userId ||
    user.team_id !== teamId ||
    user.deleted ||
    user.is_bot ||
    user.is_app_user ||
    user.is_stranger ||
    user.id === 'USLACKBOT'
  ) {
    throw new PublicError(
      'Quick games require an active member of this Slack workspace.'
    );
  }

  const email = user.profile?.email?.trim().toLowerCase();
  if (user.is_email_confirmed !== true || !email) {
    throw new PublicError(
      'JTSpike needs a confirmed Slack email. Verify your address or ask your Slack admin to check email access.'
    );
  }
  const [local, domain, extra] = email.split('@');
  if (
    !local ||
    !domain ||
    extra != null ||
    !config.jtspike.allowedEmailDomains.some(
      value => value.trim().toLowerCase() === domain
    )
  ) {
    throw new PublicError('Use a Slack email from an approved JTSpike domain.');
  }

  const matches = await tx('players')
    .select('id', 'name')
    .where({ isActive: true })
    .whereRaw('lower(??) = ?', ['emailAddress', email])
    .limit(2);
  if (!matches.length) {
    throw new PublicError(
      'Create or activate a JTSpike player with the same email as your Slack account.'
    );
  }
  if (matches.length !== 1) {
    throw new PublicError(
      'Multiple players match your Slack email. Ask your JTSpike admin to resolve this.'
    );
  }
  return matches[0];
};

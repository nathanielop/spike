import config from '#src/config.js';
import PublicError from '#src/constants/public-error.js';
import call from '#src/slack/call.js';

export default async ({ userId, teamId }) => {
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
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) {
    throw new PublicError('Check your email address in Slack.');
  }
  return email;
};

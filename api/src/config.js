const { process } = globalThis;

const { env } = process;

export default {
  database: {
    connectionString: env.POSTGRES_CONNECTION_STRING,
    name: env.POSTGRES_DATABASE_NAME
  },
  ids: {
    alphabet: env.ID_ALPHABET,
    size: parseInt(env.ID_SIZE)
  },
  jtspike: {
    allowedEmailDomains: env.ALLOWED_EMAIL_DOMAINS.split(','),
    appUrl: env.APP_URL,
    sharedKey: env.SHARED_KEY
  },
  slack: {
    signingSecret: env.SLACK_SIGNING_SECRET,
    botToken: env.SLACK_BOT_TOKEN,
    teamId: env.SLACK_TEAM_ID,
    webhookUrl: env.SLACK_WEBHOOK_URL
  },
  version: env.VERSION
};

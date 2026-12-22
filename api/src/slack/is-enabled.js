import config from '#src/config.js';

export default () => {
  const { signingSecret, botToken, teamId } = config.slack;
  return !!(signingSecret && botToken && teamId);
};

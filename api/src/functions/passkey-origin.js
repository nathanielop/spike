import config from '#src/config.js';

export default ({ authenticate = false } = {}) => {
  const { origin, hostname } = new globalThis.URL(config.jtspike.appUrl);
  const origins = ['https://jtspike.com', 'https://www.jtspike.com'];
  if (!origins.includes(origin)) {
    return { expectedOrigin: origin, expectedRPID: hostname };
  }
  return {
    expectedOrigin: origins,
    expectedRPID: authenticate
      ? ['jtspike.com', 'www.jtspike.com']
      : 'jtspike.com'
  };
};

import config from '#src/config.js';

export default () => {
  const { origin, hostname } = new globalThis.URL(config.jtspike.appUrl);
  return { expectedOrigin: origin, expectedRPID: hostname };
};

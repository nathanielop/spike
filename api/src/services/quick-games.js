import db from '#src/constants/db.js';
import isEnabled from '#src/slack/is-enabled.js';
import processQueue from '#src/slack/process-queue.js';

let timer;
let pending;
let stopped;
let lastCleanup = 0;

const run = async () => {
  let busy;
  try {
    busy = await processQueue();
    if (Date.now() - lastCleanup > 3600000) {
      const cutoff = new Date(Date.now() - 24 * 3600000);
      await db('slackLinkCodes').where('expiresAt', '<=', new Date()).delete();
      await db('quickGameEvents').where('processedAt', '<', cutoff).delete();
      await db('quickGameLobbies')
        .whereNot('status', 'open')
        .where('expiresAt', '<', cutoff)
        .delete();
      lastCleanup = Date.now();
    }
  } catch (error) {
    globalThis.console.error(
      'Quick game worker failed',
      error.code ?? error.name
    );
  }
  if (!stopped) timer = globalThis.setTimeout(start, busy ? 100 : 1500);
};

const start = () => {
  pending = run();
};

export default {
  dependsOn: ['db'],
  start: async () => {
    if (!isEnabled()) return;
    stopped = false;
    start();
  },
  stop: async () => {
    stopped = true;
    globalThis.clearTimeout(timer);
    await pending;
  }
};

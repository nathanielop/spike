import db from '#src/constants/db.js';
import reviewMarket from '#src/functions/review-market.js';

let timer;
let pending;
let stopped;

const run = async () => {
  let next;
  try {
    next = await db.transaction(tx => reviewMarket(tx));
  } catch (error) {
    globalThis.console.error('Market trader paused', error.code ?? error.name);
  }
  if (stopped) return;
  const delay = next
    ? Math.max(next - Date.now(), 1000 + Math.random() * 12000)
    : 60000 + Math.random() * 120000;
  timer = globalThis.setTimeout(start, Math.min(delay, 2_147_483_647));
};

const start = () => {
  pending = run();
};

export default {
  dependsOn: ['db'],
  start: async () => {
    stopped = false;
    start();
  },
  stop: async () => {
    stopped = true;
    globalThis.clearTimeout(timer);
    await pending;
  }
};

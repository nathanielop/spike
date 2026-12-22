import config from '#src/config.js';
import disk from '#src/constants/disk.js';

const {
  AbortController,
  TextDecoder,
  clearTimeout,
  document,
  fetch,
  setTimeout
} = globalThis;
const listeners = new Set();
let connection;
let retry;
let ready = false;
let failures = 0;

const refresh = () => {
  for (const listener of listeners) listener();
};

const connect = async () => {
  clearTimeout(retry);
  connection?.abort();
  ready = false;
  if (document.hidden || !listeners.size) return;

  const controller = new AbortController();
  connection = controller;
  const { signal } = controller;
  let timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${config.jtspike.apiUrl}/game-events`, {
      method: 'POST',
      headers: { Accept: 'text/event-stream' },
      body: disk.get('grantKey'),
      signal
    });
    if (
      !response.ok ||
      !response.headers.get('content-type')?.startsWith('text/event-stream')
    ) {
      throw new Error('Game stream unavailable');
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (!signal.aborted) {
      const { value, done } = await reader.read();
      if (done) break;
      clearTimeout(timeout);
      timeout = setTimeout(() => controller.abort(), 50000);
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split('\n\n');
      buffer = events.pop();
      if (events.some(event => event.startsWith('data: '))) {
        failures = 0;
        ready = true;
        refresh();
      }
    }
  } catch {
    if (!failures && !ready && controller === connection && !document.hidden) {
      refresh();
    }
  } finally {
    clearTimeout(timeout);
    if (controller === connection && listeners.size && !document.hidden) {
      ready = false;
      retry = setTimeout(connect, Math.min(30000, 1500 * 2 ** failures));
      failures = Math.min(failures + 1, 5);
    }
  }
};

export default listener => {
  listeners.add(listener);
  if (listeners.size === 1) {
    document.addEventListener('visibilitychange', connect);
    connect();
  } else if (ready) listener();
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      document.removeEventListener('visibilitychange', connect);
      clearTimeout(retry);
      connection?.abort();
      connection = null;
      failures = 0;
      ready = false;
    }
  };
};

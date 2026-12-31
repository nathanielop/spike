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

const refresh = topic => {
  for (const listener of listeners) listener(topic);
};

const disconnect = () => {
  clearTimeout(retry);
  connection?.abort();
  connection = null;
  ready = false;
};

const connect = async () => {
  disconnect();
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
      if (done) throw new Error('Game stream closed');
      clearTimeout(timeout);
      timeout = setTimeout(() => controller.abort(), 50000);
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split('\n\n');
      buffer = events.pop();
      const updates = events.filter(event => event.startsWith('data: '));
      if (updates.length) {
        failures = 0;
        ready = true;
        refresh(
          updates.every(event => event === 'data: market') ? 'market' : 'games'
        );
      }
    }
  } catch {
    if (!ready && controller === connection) {
      setTimeout(() => {
        if (controller === connection && !document.hidden) refresh();
      }, 0);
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
    globalThis.addEventListener('pagehide', disconnect);
    connect();
  } else if (ready || failures) listener();
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      document.removeEventListener('visibilitychange', connect);
      globalThis.removeEventListener('pagehide', disconnect);
      disconnect();
      failures = 0;
    }
  };
};

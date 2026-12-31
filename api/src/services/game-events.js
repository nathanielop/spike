import pg from 'pg';

import config from '#src/config.js';

const { clearInterval, clearTimeout, setInterval, setTimeout } = globalThis;
const clients = new Map();
let connection;
let reconnect;
let heartbeat;
let stopping = false;

const send = (response, message) => {
  if (!response.write(message)) response.destroy();
};

const broadcast = (playerId, market = false) => {
  for (const [response, id] of clients) {
    if (!playerId || id === playerId) send(response, 'data: games\n\n');
    else if (market) send(response, 'data: market\n\n');
  }
};

const listen = async () => {
  const client = new pg.Client({
    connectionString: config.database.connectionString,
    connectionTimeoutMillis: 10000,
    keepAlive: true
  });
  connection = client;
  const retry = () => {
    if (connection !== client) return;
    connection = null;
    client.end().catch(() => {});
    reconnect = setTimeout(listen, 3000);
    globalThis.console.error('Game event listener disconnected. Reconnecting.');
  };
  client.on('error', retry);
  client.on('end', retry);
  client.on('notification', ({ channel, payload }) =>
    broadcast(payload, channel === 'jtspike_market')
  );
  try {
    await client.connect();
    await client.query('listen jtspike_games');
    await client.query('listen jtspike_market');
    broadcast();
  } catch {
    retry();
  }
};

export default {
  start: async () => {
    stopping = false;
    heartbeat = setInterval(() => {
      for (const response of clients.keys()) send(response, ': keep-alive\n\n');
    }, 20000);
    await listen();
  },
  subscribe: (response, playerId) => {
    if (response.destroyed) return;
    if (stopping) return response.writeHead(503).end();
    response.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no'
    });
    clients.set(response, playerId);
    response.once('close', () => clients.delete(response));
    send(response, 'data: ready\n\n');
  },
  stop: async () => {
    stopping = true;
    clearInterval(heartbeat);
    clearTimeout(reconnect);
    const client = connection;
    connection = null;
    for (const response of clients.keys()) response.end();
    clients.clear();
    await client?.end();
  }
};

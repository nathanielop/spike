import assert from 'node:assert/strict';
import { EventEmitter, once } from 'node:events';
import test from 'node:test';

const { SPIKE_TEST_DATABASE_URL: url } = process.env;

test(
  'SSE delivers committed game changes, private refreshes and anonymous market updates',
  {
    skip: !url && 'Set SPIKE_TEST_DATABASE_URL to a local test database',
    timeout: 10000
  },
  async t => {
    const database = new globalThis.URL(url);
    assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(database.hostname));
    assert.match(database.pathname, /^\/[a-zA-Z0-9_]+_test$/);
    assert.equal(database.search, '');
    Object.assign(process.env, {
      POSTGRES_CONNECTION_STRING: url,
      ALLOWED_EMAIL_DOMAINS: 'example.test'
    });
    const { default: db } = await import('#src/constants/db.js');
    const { default: events } = await import('#src/services/game-events.js');
    const { default: notify } = await import(
      '#src/functions/notify-game-change.js'
    );
    t.after(async () => {
      await events.stop();
      await db.destroy();
    });
    await events.start();
    const subscribe = id => {
      const response = new EventEmitter();
      response.messages = [];
      response.writeHead = (status, headers) => {
        assert.equal(status, 200);
        assert.equal(headers['Content-Type'], 'text/event-stream');
      };
      response.write = message => {
        response.messages.push(message);
        response.emit('message');
        return true;
      };
      response.end = () => response.emit('close');
      events.subscribe(response, id);
      assert.deepEqual(response.messages, ['data: ready\n\n']);
      return response;
    };
    const first = subscribe('first');
    const second = subscribe('second');
    const canceled = await db.transaction();
    await notify(canceled);
    await canceled.rollback();
    const firstMessage = once(first, 'message');
    await notify(db, 'first');
    await firstMessage;
    const both = Promise.all([once(first, 'message'), once(second, 'message')]);
    await db.transaction(async tx => {
      await notify(tx);
      await notify(tx);
    });
    await both;
    assert.equal(first.messages.length, 3);
    assert.deepEqual(second.messages, ['data: ready\n\n', 'data: games\n\n']);
    const market = Promise.all([
      once(first, 'message'),
      once(second, 'message')
    ]);
    await db.raw("select pg_notify('jtspike_market', ?)", ['first']);
    await market;
    assert.equal(first.messages.at(-1), 'data: games\n\n');
    assert.equal(second.messages.at(-1), 'data: market\n\n');
    second.end();
    const final = once(first, 'message');
    await notify(db);
    await final;
    assert.equal(second.messages.length, 3);
  }
);

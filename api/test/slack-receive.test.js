import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { createHmac } from 'node:crypto';
import { Readable } from 'node:stream';
import test from 'node:test';
import { URLSearchParams } from 'node:url';

import receive from '#src/slack/receive.js';

const slack = {
  signingSecret: 'test-secret',
  botToken: 'test-token',
  teamId: 'T1'
};
const command =
  'command=%2Fqg&team_id=T1&channel_id=C1&user_id=U1&response_url=ignored&text=';
const action = (id, value) =>
  new URLSearchParams({
    payload: JSON.stringify({
      type: 'block_actions',
      team: { id: 'T1' },
      channel: { id: 'C1' },
      user: { id: 'U1' },
      actions: [{ action_id: id, value }],
      response_url: 'ignored'
    })
  }).toString();

const request = async ({
  url = '/slack/commands',
  body = command,
  timestamp = Math.floor(Date.now() / 1000),
  signature,
  settings = slack,
  insert
}) => {
  const raw = Buffer.from(body);
  const signed = createHmac('sha256', slack.signingSecret)
    .update(`v0:${timestamp}:`)
    .update(raw)
    .digest('hex');
  const req = Readable.from([raw.subarray(0, 7), raw.subarray(7)]);
  req.url = url;
  req.headers = {
    'x-slack-request-timestamp': String(timestamp),
    'x-slack-signature': signature ?? `v0=${signed}`
  };
  const res = {
    end() {
      assert.ok(!this.writableEnded);
      this.writableEnded = true;
    }
  };
  const db = table => ({
    insert: event => ({
      onConflict: key => ({
        ignore: async () => {
          assert.equal(table, 'quickGameEvents');
          assert.equal(key, 'id');
          await insert(event);
          assert.ok(!res.writableEnded);
        }
      })
    })
  });
  await receive(req, res, { slack: settings, db });
  assert.ok(res.writableEnded);
  return res.statusCode;
};

test('signed quick-game commands and buttons store only the intended event fields', async () => {
  const events = new Map();
  const insert = event => events.set(event.id, event);
  const timestamp = Math.floor(Date.now() / 1000);
  for (const args of [
    {},
    {},
    { body: command + 'leave' },
    { body: command + 'link' },
    { url: '/slack/actions', body: action('qg_join', 'lobby1') },
    { url: '/slack/actions', body: action('qg_leave', 'lobby1') }
  ]) {
    assert.equal(await request({ ...args, timestamp, insert }), 200);
  }
  assert.equal(events.size, 5);
  const rows = [...events.values()].map(({ id, createdAt, ...event }) => {
    assert.match(id, /^[a-f0-9]{64}$/);
    assert.ok(createdAt instanceof Date);
    return event;
  });
  const ids = { teamId: 'T1', channelId: 'C1', userId: 'U1' };
  assert.deepEqual(rows, [
    { ...ids, action: 'join', lobbyId: null },
    { ...ids, action: 'leave', lobbyId: null },
    { ...ids, action: 'link', lobbyId: null },
    { ...ids, action: 'join', lobbyId: 'lobby1' },
    { ...ids, action: 'leave', lobbyId: 'lobby1' }
  ]);
});

test('unauthorized or malformed requests never reach event storage', async () => {
  let calls = 0;
  const insert = () => {
    calls++;
  };
  const now = Math.floor(Date.now() / 1000);
  for (const [options, status] of [
    [{ settings: { ...slack, botToken: '' } }, 404],
    [{ settings: { ...slack, signingSecret: '' } }, 404],
    [{ settings: { ...slack, teamId: '' } }, 404],
    [{ timestamp: now - 301 }, 401],
    [{ timestamp: now + 360 }, 401],
    [{ signature: 'v0=bad' }, 401],
    [{ signature: 'v0=' + '0'.repeat(64) }, 401],
    [{ body: command.replace('T1', 'T2') }, 403],
    [{ body: command.replace('%2Fqg', '%2Fother') }, 400],
    [{ body: command + 'join' }, 400],
    [{ body: command + 'x'.repeat(256 * 1024) }, 413],
    [{ url: '/slack/actions', body: 'payload=invalid' }, 400],
    [{ url: '/slack/actions', body: action('other', 'lobby1') }, 400],
    [{ url: '/slack/actions', body: action('qg_join', '') }, 400]
  ]) {
    assert.equal(await request({ ...options, insert }), status);
  }
  assert.equal(calls, 0);
});

test('a failed insert is never acknowledged as successful', async () => {
  const insert = async () => {
    throw new Error('Database unavailable');
  };
  assert.equal(await request({ insert }), 503);
});

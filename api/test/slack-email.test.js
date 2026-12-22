import assert from 'node:assert/strict';
import test from 'node:test';

import createKnex from 'knex';
import { execute, injectType, validateQuery } from 'pave';

import migration from '#src/migrations/2026-12-22-07.js';

const { env } = process;

test(
  'verified Slack email overrides are private and bound to one active player',
  {
    skip:
      !env.SPIKE_TEST_DATABASE_URL &&
      'Set SPIKE_TEST_DATABASE_URL to a local test database'
  },
  async t => {
    const url = new globalThis.URL(env.SPIKE_TEST_DATABASE_URL);
    assert.ok(['postgresql:', 'postgres:'].includes(url.protocol));
    assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
    assert.match(url.pathname, /^\/[a-zA-Z0-9_]+_test$/);
    assert.equal(url.search, '');
    Object.assign(env, {
      POSTGRES_CONNECTION_STRING: url.href,
      ALLOWED_EMAIL_DOMAINS: 'example.test',
      ID_ALPHABET:
        'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
      ID_SIZE: '12',
      SLACK_TEAM_ID: 'T1',
      SLACK_BOT_TOKEN: 'fixture',
      SLACK_SIGNING_SECRET: 'fixture'
    });
    const { default: schema } = await import('#src/schema/index.js');
    const { default: createLoad } = await import(
      '#src/functions/create-load.js'
    );
    const { default: lookupPlayer } = await import(
      '#src/slack/lookup-player.js'
    );
    const { default: processEvent } = await import(
      '#src/slack/process-event.js'
    );
    const name = 'slack_email_test_' + process.pid;
    const tx = createKnex({
      client: 'pg',
      connection: url.href,
      searchPath: [name]
    });
    await tx.schema.createSchema(name);
    t.after(async () => {
      await tx.schema.dropSchema(name, true);
      await tx.destroy();
    });
    await tx.schema
      .createTable('players', table => {
        table.text('id').primary();
        table.text('name');
        table.text('emailAddress');
        table.boolean('isActive').defaultTo(true);
      })
      .createTable('quickGameEvents', table => {
        table.increments('id');
        for (const key of ['teamId', 'userId', 'channelId', 'action']) {
          table.text(key);
        }
        for (const key of ['createdAt', 'processedAt', 'retryAt']) {
          table.datetime(key);
        }
        table.integer('attempts').defaultTo(0);
      });
    await migration.up(tx);
    const player = {
      id: 'first',
      name: 'First',
      emailAddress: 'first@example.test'
    };
    const other = {
      id: 'second',
      name: 'Second',
      emailAddress: 'second@example.test'
    };
    await tx('players').insert([player, other]);
    const run = async (query, account) =>
      execute({
        type: 'root',
        schema,
        context: { load: createLoad({ tx }), player: account },
        query: validateQuery({ type: 'root', schema, query: injectType(query) })
      });
    const get = async account =>
      (await run({ slackAccount: { emailAddress: {}, enabled: {} } }, account))
        .slackAccount;
    const save = (emailAddress, code, account = player) =>
      run({ updateSlackEmail: { $: { emailAddress, code } } }, account);
    const slack = { teamId: 'T1', userId: 'U1', channelId: 'C1' };
    const lookup = (overrides = {}) =>
      lookupPlayer({ tx, ...slack, ...overrides });
    let email = 'First@Example.test';
    let confirmed = true;
    let message;
    t.mock.method(globalThis, 'fetch', async (url, options) => {
      let data;
      if (url.pathname === '/api/users.info') {
        data = {
          ok: true,
          user: {
            id: url.searchParams.get('user'),
            team_id: 'T1',
            is_email_confirmed: confirmed,
            profile: { email }
          }
        };
      } else {
        assert.equal(url.pathname, '/api/chat.postEphemeral');
        const payload = JSON.parse(options.body);
        assert.equal(payload.channel, 'C1');
        assert.equal(payload.user, 'U1');
        message = payload.text;
        data = { ok: true };
      }
      return { ok: true, json: async () => data };
    });
    const issue = async () => {
      message = '';
      await tx('quickGameEvents').insert({
        ...slack,
        action: 'link',
        createdAt: new Date()
      });
      await tx.transaction(processEvent);
      assert.match(message, /private/);
      return message.match(/[0-9a-f]{16}/)[0];
    };

    assert.equal((await lookup()).id, player.id);
    await assert.rejects(get(null), /Sign in/);
    await assert.rejects(save('', null, null), /Sign in/);
    email = 'Personal+Test@Outside.test';
    await assert.rejects(lookup(), /qg link/);
    await assert.rejects(lookup({ teamId: 'T2' }), /workspace/);
    confirmed = false;
    await assert.rejects(lookup(), /confirmed/);
    confirmed = true;
    const expired = await issue();
    await tx('slackLinkCodes').update({ expiresAt: new Date(0) });
    await assert.rejects(save(email, expired), /Check/);
    const first = await issue();
    const code = await issue();
    await assert.rejects(save(email, first), /Check/);
    await assert.rejects(save('wrong@example.test', code), /Check/);
    await save(' ' + email + ' ', code);
    await assert.rejects(save(email, code), /Check/);
    assert.equal((await get(player)).emailAddress, email.toLowerCase());
    assert.equal((await get(other)).emailAddress, null);
    assert.equal(
      (await tx('players').where({ id: player.id }).first()).emailAddress,
      player.emailAddress
    );
    assert.equal((await lookup()).id, player.id);
    await assert.rejects(lookup({ userId: 'U2' }), /qg link/);
    await assert.rejects(save(email, await issue(), other), /already linked/);
    await tx('players').where({ id: player.id }).update({ isActive: false });
    await assert.rejects(lookup(), /No active/);
    await tx('players').where({ id: player.id }).update({ isActive: true });
    email = other.emailAddress;
    await assert.rejects(save(email, await issue()), /another JTSpike/);
    email = 'changed@another.test';
    await assert.rejects(lookup(), /qg link/);
    await save(email, await issue());
    assert.equal((await lookup()).id, player.id);
    await save('');
    assert.equal((await get(player)).emailAddress, null);
    await assert.rejects(lookup(), /qg link/);
    email = player.emailAddress;
    assert.equal((await lookup()).id, player.id);
    await migration.down(tx);
  }
);

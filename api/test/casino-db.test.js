import assert from 'node:assert/strict';
import test from 'node:test';

import createKnex from 'knex';
import { execute, injectType, validateQuery } from 'pave';

import migration from '#src/migrations/2026-12-22-06.js';

const { env } = process;

test(
  'casino rounds debit once, protect the dealer card and resume across requests',
  {
    skip:
      !env.SPIKE_TEST_DATABASE_URL &&
      'Set SPIKE_TEST_DATABASE_URL to a local test database'
  },
  async t => {
    const url = new globalThis.URL(env.SPIKE_TEST_DATABASE_URL);
    assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
    assert.match(url.pathname, /^\/[a-zA-Z0-9_]+_test$/);
    assert.equal(url.search, '');
    Object.assign(env, {
      POSTGRES_CONNECTION_STRING: url.href,
      ALLOWED_EMAIL_DOMAINS: 'example.test',
      ID_ALPHABET:
        'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
      ID_SIZE: '12'
    });
    const { default: schema } = await import('#src/schema/index.js');
    const { default: createLoad } = await import(
      '#src/functions/create-load.js'
    );
    const name = 'casino_test_' + process.pid;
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
    await tx.schema.createTable('players', table => {
      table.text('id').primary();
      table.integer('credits').notNullable();
    });
    await migration.up(tx);
    await tx.raw(
      'create table "creditFlows" (like public."creditFlows" including defaults including indexes)'
    );
    const player = { id: 'casinoTester', credits: 10000 };
    await tx('players').insert(player);
    const play = async (input, who = player) => {
      const query = injectType({ casino: input ? { $: input } : {} });
      const result = await execute({
        type: 'root',
        schema,
        context: { load: createLoad({ tx }), player: who },
        query: validateQuery({ type: 'root', schema, query })
      });
      return result.casino;
    };
    await assert.rejects(play(null, null), /Sign in/);
    assert.deepEqual((await play()).rounds, []);
    for (const amount of [0, -10, 9, 15, 1010]) {
      await assert.rejects(
        play({ action: 'dice', choice: 'over', amount }),
        /Bet 10/
      );
    }
    await tx('players').update({ credits: 5 });
    await assert.rejects(play({ action: 'plinko', amount: 10 }), /Not enough/);
    await tx('players').update({ credits: player.credits });
    const place = () => play({ action: 'plinko', amount: 100 });
    const results = await Promise.allSettled([place(), place()]);
    assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
    let state = await play();
    assert.equal(state.rounds.length, 1);
    let balance = 9900 + state.rounds[0].payout;
    assert.equal(state.credits, balance);
    const act = (action, amount, choice) =>
      play({ action, amount, choice, version: state.rounds[0].version });
    state = await act('dice', 100, 'seven');
    balance += state.rounds[0].payout - 100;
    assert.equal(state.credits, balance);
    for (let i = 0; i < 30; i++) {
      state = await act('blackjack', 50);
      balance -= 50;
      const hand = state.rounds[0];
      if (hand.payout === null) break;
      balance += hand.payout;
    }
    assert.equal(state.credits, balance);
    assert.equal(state.rounds[0].dealer.length, 1);
    const net = async () =>
      Number(
        (
          await tx('creditFlows')
            .where({ source: 'casino' })
            .sum('amount as amount')
            .first()
        ).amount
      );
    assert.equal(await net(), balance + 50 - player.credits);
    assert.deepEqual(await play(), state);
    await assert.rejects(act('plinko', 10), /Finish/);
    const stale = state.rounds[0].version;
    state = await act('stand');
    assert.ok(state.rounds[0].dealer.length >= 2);
    assert.equal(state.credits, balance + state.rounds[0].payout);
    await assert.rejects(play({ action: 'stand', version: stale }), /changed/);
    assert.deepEqual(await play(), state);
    assert.equal(await net(), state.credits - player.credits);
    await migration.down(tx);
  }
);

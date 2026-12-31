import assert from 'node:assert/strict';
import test from 'node:test';

import createKnex from 'knex';
import { execute, injectType, validateQuery } from 'pave';

import assignItemRarity from '#src/functions/assign-item-rarity.js';
import itemPrice from '#src/functions/item-price.js';
import rankStoreRelease from '#src/functions/rank-store-release.js';
import migration from '#src/migrations/2026-12-22-08.js';

test('higher prices favor higher tiers, with one capped legendary per winning batch', () => {
  const items = [500, 1500, 3500, 7000].map(price => ({
    price,
    isForSale: true
  }));
  assert.deepEqual(
    assignItemRarity(items, { draw: () => 70 }).map(i => i.rarity),
    ['common', 'uncommon', 'rare', 'epic']
  );
  for (const roll of [0, 1, 2]) {
    const ranked = rankStoreRelease(items, () => roll);
    assert.equal(
      ranked.filter(item => item.rarity === 'legendary').length,
      roll === 0 ? 1 : 0
    );
  }
  const candidates = [
    { price: 5000, isForSale: true, sold: 4 },
    { price: 5000, isForSale: false },
    { price: 5000, isForSale: true, limitedTo: 4 },
    { price: 5000, isForSale: true, sold: 2 },
    { price: 5000, isForSale: true, sold: 0, limitedTo: 1 }
  ];
  const ranked = assignItemRarity(candidates, {
    legendaryCount: 5,
    draw: () => 0
  });
  assert.deepEqual(
    ranked.filter(i => i.rarity === 'legendary').map(i => i.limitedTo),
    [3, 1]
  );
  const item = { price: 250, discountedPrice: 100, rarity: 'rare' };
  assert.equal(itemPrice(item, 'price'), 313);
  assert.equal(itemPrice(item, 'discountedPrice'), 125);
  assert.equal(
    itemPrice({ ...item, discountedPrice: 0 }, 'discountedPrice'),
    0
  );
});

const { env } = process;
test(
  'migration, recurring releases, admin edits and concurrent checkout agree on rarity and stock',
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
    const { default: weekly } = await import(
      '#src/work-types/create-store-items.js'
    );
    const { default: seasonal } = await import(
      '#src/functions/create-season-items.js'
    );
    const { default: seed } = await import('#src/functions/seed-store.js');
    const name = 'rarity_test_' + process.pid;
    const tx = createKnex({
      client: 'pg',
      connection: url.href,
      searchPath: [name]
    });
    await tx.schema.createSchema(name);
    await tx.raw(
      'create table "creditFlows" (like public."creditFlows" including defaults including indexes)'
    );
    t.after(async () => {
      await tx.schema.dropSchema(name, true);
      await tx.destroy();
    });
    await tx.schema
      .createTable('items', table => {
        table.text('id').primary();
        table.text('type');
        table.text('description');
        table.jsonb('attributes');
        table.text('name');
        table.integer('price');
        table.integer('discountedPrice');
        table.integer('limitedTo');
        table.boolean('isForSale');
        table.datetime('createdAt');
      })
      .createTable('itemPurchases', table => {
        table.text('id').primary();
        table.text('playerId');
        table.text('itemId');
        table.boolean('isEquipped');
        table.datetime('createdAt');
      })
      .createTable('players', table => {
        table.text('id').primary();
        table.integer('credits');
      });
    const players = [
      'firstPlayer1',
      'otherPlayer2',
      'thirdPlayer3',
      'fourPlayer44'
    ].map(id => ({ id, credits: 5000 }));
    await tx('players').insert(players);
    const old = {
      type: 'badge',
      attributes: { children: 'A' },
      name: 'Original',
      price: 500,
      discountedPrice: 400,
      isForSale: true
    };
    await tx('items').insert([
      { ...old, id: 'originalGear' },
      ...Array.from({ length: 59 }, (_, i) => ({
        ...old,
        id: String(i).padStart(12, '0'),
        name: 'Gear ' + i
      }))
    ]);
    await tx('itemPurchases').insert(
      players.map(({ id }) => ({
        id,
        playerId: id,
        itemId: 'originalGear',
        isEquipped: true
      }))
    );
    const before = await tx('itemPurchases').orderBy('id');
    await migration.up(tx);
    assert.deepEqual(await tx('itemPurchases').orderBy('id'), before);
    const original = await tx('items').where({ id: 'originalGear' }).first();
    assert.notEqual(original.rarity, 'legendary');
    assert.equal(original.discountedPrice, 400);
    const top = await tx('items').where({ rarity: 'legendary' });
    assert.ok(
      top.length > 0 && top.every(i => i.limitedTo >= 1 && i.limitedTo <= 3)
    );
    await assert.rejects(
      tx('items').where({ id: top[0].id }).update({ limitedTo: null }),
      /legendarySupply/i
    );
    const run = async (query, player = { ...players[0], isSuperAdmin: true }) =>
      execute({
        type: 'root',
        schema,
        context: { load: createLoad({ tx }), player },
        query: validateQuery({ type: 'root', schema, query: injectType(query) })
      });
    const create = changes =>
      run({
        createItem: {
          $: { ...old, name: 'New', ...changes },
          createdItem: { id: {} }
        }
      });
    await assert.rejects(
      create({ rarity: 'legendary', limitedTo: 4 }),
      /Legendary/
    );
    await assert.rejects(create({ rarity: 'legendary' }), /Legendary/);
    await assert.rejects(create({ rarity: 'invalid' }));
    const {
      createItem: {
        createdItem: { id }
      }
    } = await create({ rarity: 'epic' });
    const list = () =>
      run({
        items: {
          id: {},
          price: {},
          basePrice: {},
          discountedPrice: {},
          baseDiscountedPrice: {},
          rarity: {}
        },
        itemRarities: { name: {}, percent: {} }
      });
    const { items, itemRarities } = await list();
    assert.equal(itemRarities.length, 5);
    assert.deepEqual(
      items.find(i => i.id === id),
      {
        id,
        price: 750,
        basePrice: 500,
        discountedPrice: 600,
        baseDiscountedPrice: 400,
        rarity: 'epic',
        _type: 'item'
      }
    );
    const edit = changes => run({ updateItem: { $: { id, ...changes } } });
    await assert.rejects(
      edit({ id: 'originalGear', rarity: 'legendary', limitedTo: 3 }),
      /already owned/
    );
    await edit({ rarity: 'legendary', limitedTo: 1 });
    await edit({ name: 'Revised' });
    const updated = (await list()).items.find(i => i.id === id);
    assert.equal(updated.price, 1000);
    assert.equal(updated.discountedPrice, 800);
    await assert.rejects(edit({ limitedTo: null }), /Legendary/);
    const buy = (player, expectedTotal) =>
      run({ purchaseCart: { $: { itemIds: [id], expectedTotal } } }, player);
    await assert.rejects(buy(players[0], 600), /price changed/);
    const results = await Promise.allSettled(
      players.map(player => buy(player, 800))
    );
    assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal((await tx('itemPurchases').where({ itemId: id })).length, 1);
    assert.deepEqual(
      (await tx('creditFlows').where({ source: 'store' }).pluck('amount')).map(
        Number
      ),
      [-800]
    );
    assert.equal((await tx('items').where({ id }).first()).isForSale, false);
    assert.equal(
      (await tx('players').pluck('credits')).reduce((a, b) => a + b),
      19200
    );
    assert.equal(await seed({ tx }), 18);
    assert.equal(await seed({ tx }), 0);
    const release = () =>
      tx.transaction(trx => weekly({ load: createLoad({ tx: trx }) }));
    await Promise.all([release(), release()]);
    const current = await tx('items').whereLike('name', 'Prism %');
    assert.equal(current.length, 1);
    await seasonal({ tx, season: 101, createdAt: new Date() });
    const season = await tx('items').whereLike('name', 'Season 101%');
    assert.equal(season.length, 3);
    assert.ok(season.filter(item => item.rarity === 'legendary').length <= 1);
  }
);

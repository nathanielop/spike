import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { execute, validateQuery } from 'pave';

import courts from '#src/constants/court-collection.js';
import effects from '#src/constants/effect-collection.js';
import expansion from '#src/constants/effect-expansion.js';
import frames from '#src/constants/frame-collection.js';
import gear from '#src/constants/gear-collection.js';
import validateEffect from '#src/functions/validate-effect.js';
import validateItemSupply from '#src/functions/validate-item-supply.js';
import profileEffects from '../../www/src/constants/profile-effects.js';

const collection = [...courts, ...frames, ...gear];

test('all fourteen effects are supported by the editor and renderer across the five rarities', async () => {
  const all = [...effects, ...expansion];
  assert.equal(all.length, 14);
  assert.equal(new Set(all.map(e => e.attributes.effect)).size, all.length);
  assert.equal(Object.keys(profileEffects).length, all.length);
  assert.throws(
    () => validateEffect({ type: 'effect', attributes: { effect: 'invalid' } }),
    /supported/
  );
  for (const item of all) {
    validateEffect(item);
    validateItemSupply(item);
    const key = item.attributes.effect;
    const style = profileEffects[key];
    assert.equal(style.name, item.name);
    assert.ok(item.price > 0 && item.description.trim());
    if (!style.particles) {
      const url = new globalThis.URL(
        `../../www/src/public/effects/${key}.svg`,
        import.meta.url
      );
      const svg = await readFile(url, 'utf8');
      assert.match(svg, /prefers-reduced-motion/);
      assert.doesNotMatch(svg, /<script\b|\bhref=["'](?!#)/i);
    }
  }
  for (const rarity of ['common', 'uncommon', 'rare', 'epic', 'legendary']) {
    assert.equal(expansion.filter(item => item.rarity === rarity).length, 2);
  }
});

test('the 60 collectibles have distinct names, valid prices and local artwork', async () => {
  const names = new Set();
  const files = new Set();
  const counts = {};
  for (const { name, price, description, type, attributes } of collection) {
    assert.ok(name.trim() && name === name.trim());
    assert.ok(!names.has(name.toLowerCase()), name);
    names.add(name.toLowerCase());
    assert.ok(description.trim(), name);
    assert.ok(Number.isSafeInteger(price) && price > 0, name);
    counts[type] = (counts[type] ?? 0) + 1;

    const file =
      type === 'theme'
        ? `courts/${attributes.court}.svg`
        : type === 'avatarEffect'
          ? `frames/${attributes.frame}.svg`
          : `store/${attributes.src}`;
    assert.match(file, /^(courts|frames|store)\/[a-z0-9-]+\.svg$/, name);
    assert.ok(!files.has(file), file);
    files.add(file);
    const url = new globalThis.URL(
      `../../www/src/public/${file}`,
      import.meta.url
    );
    const svg = await readFile(url, 'utf8');
    assert.match(svg, /<svg\b[^>]*\bviewBox="[^"]+"/, file);
    assert.match(svg, /<(path|circle|rect|ellipse|polygon)\b/, file);
    assert.match(svg, /<\/svg>\s*$/, file);
    assert.doesNotMatch(svg, /<script\b|\bhref=["'](?!#)/i, file);
  }
  assert.deepEqual(counts, { theme: 8, avatarEffect: 24, hat: 12, badge: 16 });
});

const { env } = process;

test(
  'store migration, checkout and equipment',
  {
    skip:
      !env.SPIKE_TEST_DATABASE_URL &&
      'Set SPIKE_TEST_DATABASE_URL to a migrated local test database'
  },
  async t => {
    const url = new globalThis.URL(env.SPIKE_TEST_DATABASE_URL);
    assert.ok(['postgresql:', 'postgres:'].includes(url.protocol));
    assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
    assert.match(url.pathname, /^\/[a-zA-Z0-9_]+_test$/);
    assert.equal(url.search, '');
    Object.assign(env, {
      POSTGRES_CONNECTION_STRING: url.href,
      POSTGRES_DATABASE_NAME: url.pathname.slice(1),
      ALLOWED_EMAIL_DOMAINS: 'example.test',
      ID_ALPHABET:
        'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
      ID_SIZE: '12',
      SLACK_WEBHOOK_URL: ''
    });

    await import('#src/services/db.js');
    const { default: db } = await import('#src/constants/db.js');
    const { default: schema } = await import('#src/schema/index.js');
    const { default: createLoad } = await import(
      '#src/functions/create-load.js'
    );
    const { default: createId } = await import('#src/functions/create-id.js');
    const { default: migration } = await import(
      '#src/migrations/2026-12-22-04.js'
    );
    const tx = await db.transaction();
    t.after(async () => {
      await tx.rollback();
      await db.destroy();
    });
    for (const table of ['players', 'items', 'itemPurchases', 'creditFlows']) {
      await tx.raw(
        'create temporary table ?? (like public.?? including defaults including indexes) on commit drop',
        [table, table]
      );
    }

    const playerId = createId();
    const createdAt = new Date();
    const total = collection.reduce((sum, item) => sum + item.price, 0);
    await tx('players').insert({
      id: playerId,
      name: 'Collector',
      emailAddress: 'collector@example.test',
      passwordHash: 'fixture',
      credits: total * 2,
      isActive: true,
      isAdmin: false,
      isSuperAdmin: false,
      points: 0,
      elo: 250,
      createdAt
    });
    const run = async query => {
      const load = createLoad({ tx });
      const player = await load('players', playerId);
      return execute({
        type: 'root',
        schema,
        context: { load, player, shouldNotify: false },
        query: validateQuery({ query, schema, type: 'root' })
      });
    };
    const legacyId = createId();
    await tx('items').insert({
      id: legacyId,
      type: 'badge',
      name: 'Original medal',
      attributes: { children: '🥇' },
      isForSale: false,
      price: 0,
      createdAt
    });
    await tx('itemPurchases').insert({
      id: createId(),
      playerId,
      itemId: legacyId,
      isEquipped: true,
      createdAt
    });

    await t.test(
      'preserves existing gear, purchases and case-insensitive name collisions',
      async subtest => {
        const fixture = await tx.transaction();
        subtest.after(() => fixture.rollback());
        await fixture('items').insert({
          id: createId(),
          name: gear[0].name.toUpperCase(),
          type: 'hat',
          attributes: { src: 'beanie.png' },
          isForSale: false,
          price: 123,
          createdAt
        });
        const before = await fixture('items').select();
        const owned = await fixture('itemPurchases').select();
        await migration.up(fixture);
        const first = await fixture('items').orderBy('id');
        assert.equal(first.length, collection.length + 1);
        for (const item of before) {
          assert.deepEqual(
            first.find(row => row.id === item.id),
            item
          );
        }
        await migration.up(fixture);
        assert.deepEqual(await fixture('items').orderBy('id'), first);
        assert.deepEqual(await fixture('itemPurchases').select(), owned);
      }
    );

    await migration.up(tx);
    await t.test(
      'updates only original item descriptions and preserves purchases',
      async subtest => {
        const { default: descriptions } = await import(
          '#src/migrations/2026-12-22-05.js'
        );
        const fixture = await tx.transaction();
        subtest.after(() => fixture.rollback());
        const before = await fixture('items').orderBy('id');
        const owned = await fixture('itemPurchases').select();
        await fixture('items').where({ name: 'Match Day' }).update({
          description: 'A lime roundnet ball bounces above a woven net.'
        });
        await fixture('items').where({ name: 'Round Trip' }).update({
          description: 'A lime roundnet ball caught in a metallic orbit.'
        });
        await descriptions.up(fixture);
        assert.deepEqual(await fixture('items').orderBy('id'), before);
        await fixture('items')
          .where({ name: 'Match Day' })
          .update({ description: 'Custom artwork' });
        await descriptions.up(fixture);
        assert.equal(
          (await fixture('items').where({ name: 'Match Day' }).first())
            .description,
          'Custom artwork'
        );
        assert.deepEqual(await fixture('itemPurchases').select(), owned);
      }
    );

    const { items } = await run({
      items: {
        id: {},
        name: {},
        price: {},
        description: {},
        type: {},
        attributes: {}
      }
    });
    const checkout = (itemIds, expectedTotal) =>
      run({ purchaseCart: { $: { itemIds, expectedTotal } } });
    const equip = equippedItemIds =>
      run({ updatePlayer: { $: { id: playerId, equippedItemIds } } });
    const inventory = async () =>
      (
        await run({
          player: {
            $: { id: playerId },
            credits: {},
            items: { item: { id: {} }, isEquipped: {} }
          }
        })
      ).player;
    const ids = items.map(item => item.id);

    await t.test(
      'lists the full collection and rejects stale or duplicate carts without charging',
      async () => {
        assert.equal(new Set(ids).size, 60);
        assert.equal(items.length, 60);
        for (const { id, ...item } of items) {
          assert.ok(id);
          assert.deepEqual(
            item,
            collection.find(row => row.name === item.name)
          );
        }
        const before = await inventory();
        await assert.rejects(equip([ids[0]]), /not been purchased/);
        await assert.rejects(checkout(ids, total - 1), /price changed/);
        await assert.rejects(
          checkout([ids[0], ids[0]], items[0].price * 2),
          /only once/
        );
        assert.deepEqual(await inventory(), before);
      }
    );

    await t.test(
      'purchases all 60 exactly once and equips one item of each type',
      async () => {
        await checkout(ids, total);
        await assert.rejects(checkout(ids, total), /already own/);
        const purchased = await inventory();
        assert.equal(purchased.credits, total);
        assert.deepEqual(await tx('creditFlows').select('source', 'amount'), [
          { source: 'store', amount: -total }
        ]);
        assert.equal(purchased.items.length, 61);
        assert.deepEqual(
          purchased.items.filter(i => i.isEquipped).map(i => i.item.id),
          [legacyId]
        );

        const selected = ['hat', 'badge', 'avatarEffect', 'theme'].map(
          type => items.find(i => i.type === type).id
        );
        await equip(selected);
        await assert.rejects(equip([...selected, legacyId]), /unique per type/);
        const equipped = (await inventory()).items.filter(i => i.isEquipped);
        assert.deepEqual(equipped.map(i => i.item.id).sort(), selected.sort());
        await equip([legacyId]);
        const restored = (await inventory()).items.filter(i => i.isEquipped);
        assert.deepEqual(
          restored.map(i => i.item.id),
          [legacyId]
        );
      }
    );
    await t.test(
      'effects can be layered with a frame but another effect needs its own slot',
      async () => {
        const { default: additions } = await import(
          '#src/migrations/2026-12-31-03.js'
        );
        await additions.up(tx);
        await additions.up(tx);
        const { default: more } = await import(
          '#src/migrations/2026-12-31-07.js'
        );
        await more.up(tx);
        await more.up(tx);
        const store = await run({
          items: { id: {}, price: {}, type: {}, attributes: {} }
        });
        const available = store.items.filter(item => item.type === 'effect');
        const all = [...effects, ...expansion];
        assert.equal(available.length, all.length);
        assert.deepEqual(
          available.map(item => item.attributes.effect).sort(),
          all.map(item => item.attributes.effect).sort()
        );
        const effectIds = available.map(item => item.id);
        await checkout(
          effectIds,
          available.reduce((sum, item) => sum + item.price, 0)
        );
        const frame = items.find(item => item.type === 'avatarEffect').id;
        const selected = [frame, effectIds[0]];
        await equip(selected);
        await assert.rejects(
          equip([...selected, effectIds[1]]),
          /unique per type/
        );
        const equipped = (await inventory()).items.filter(i => i.isEquipped);
        assert.deepEqual(equipped.map(i => i.item.id).sort(), selected.sort());
      }
    );
  }
);

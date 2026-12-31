import assert from 'node:assert/strict';

import checkRoomQuery from '#src/functions/check-room-query.js';
import migration from '#src/migrations/2026-12-31-08.js';
import matchFixture from '#test-support/match-fixture.js';

matchFixture('one-time New Year reward', async ({ check, ids, createId }) => {
  const gift = { newYearReward: { amount: {}, expiresAt: {} } };
  const claim = { claimNewYearReward: {} };
  await check(
    'only records eligibility for existing accounts and requires a claim within seven days',
    async ({ run, tx, balance }) => {
      await tx('players').where({ id: ids[1] }).update({ isActive: false });
      const before = await tx('players').orderBy('id');
      await tx.raw('set local search_path to pg_temp, public');
      await migration.up(tx);
      assert.deepEqual(await tx('players').orderBy('id'), before);
      const pending = await tx('newYearRewards');
      assert.equal(pending.length, ids.length);
      assert.ok(pending.every(r => r.claimedAt === null));
      assert.equal(new Set(pending.map(r => +r.expiresAt)).size, 1);
      const { rows } = await tx.raw(`
        select extract(epoch from ("expiresAt" - statement_timestamp())) as remaining
        from "newYearRewards" limit 1
      `);
      assert.ok(rows[0].remaining > 604790 && rows[0].remaining <= 604800);
      await tx('players').insert({
        ...before[0],
        id: createId(),
        name: 'New Player',
        emailAddress: 'new@example.test'
      });
      assert.equal((await tx('newYearRewards')).length, ids.length);
      assert.equal((await run(null, gift)).newYearReward, null);
      await assert.rejects(run(null, claim), /Sign in/);
      assert.throws(() => checkRoomQuery(claim), /Unlock/);
      assert.equal((await run(1, gift)).newYearReward.amount, 10000);
      assert.equal((await run(1, claim)).claimNewYearReward, 10000);
      assert.equal(await balance(1), 40000);
      assert.equal((await run(1, gift)).newYearReward, null);
      await assert.rejects(run(1, claim), /already claimed/);
      assert.equal(await balance(1), 40000);
      assert.equal(await balance(0), 30000);
      await tx('newYearRewards')
        .where({ playerId: ids[0] })
        .update({ expiresAt: tx.fn.now() });
      assert.equal((await run(0, gift)).newYearReward, null);
      await assert.rejects(run(0, claim), /expired/);
      assert.equal(await balance(0), 30000);
      assert.equal(
        (await tx('newYearRewards').whereNotNull('claimedAt')).length,
        1
      );
    }
  );
});

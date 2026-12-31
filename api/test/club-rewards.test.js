import assert from 'node:assert/strict';
import test from 'node:test';

import { DateTime, Settings } from 'luxon';

import dailyRewardRanges from '#src/constants/daily-reward-ranges.js';
import matchFixture from '#test-support/match-fixture.js';

test('daily reward probabilities cover every spin and average 132 credits', () => {
  let probability = 0;
  let expected = 0;
  for (const [credits, [low, high]] of Object.entries(dailyRewardRanges)) {
    assert.equal(probability, low);
    assert.ok(low < high);
    expected += Number(credits) * (high - low);
    probability = high;
  }
  assert.equal(probability, 1);
  assert.ok(Math.abs(expected - 132) < 0.000001);
});

matchFixture('club rewards', async ({ check, ids, createLoad }) => {
  await check(
    'claims credit the balance once per Chicago day, including short and long days',
    async ({ run, balance }) => {
      const now = Settings.now;
      try {
        let credits = await balance(4);
        for (const day of [
          '2026-03-08',
          '2026-03-09',
          '2026-11-01',
          '2026-11-02'
        ]) {
          const start = DateTime.fromISO(day, { zone: 'America/Chicago' });
          Settings.now = () => start.toMillis();
          const { claimDailyReward } = await run(4, { claimDailyReward: {} });
          assert.ok(claimDailyReward in dailyRewardRanges);
          credits += claimDailyReward;
          Settings.now = () => start.endOf('day').toMillis();
          await assert.rejects(
            run(4, { claimDailyReward: {} }),
            /already claimed/
          );
          assert.equal(await balance(4), credits);
        }
      } finally {
        Settings.now = now;
      }
    }
  );

  await check(
    'the weekly activity check keeps a player at 59 days and benches at 61 days',
    async ({ tx }) => {
      const { default: config } = await import('#src/config.js');
      const version = config.version;
      try {
        config.version = 'production';
        const { default: bench } = await import(
          '#src/work-types/bench-inactive-players.js'
        );
        const daysAgo = days => new Date(Date.now() - days * 86400000);
        await tx('players').update({ createdAt: daysAgo(90) });
        await tx('players')
          .where({ id: ids[4] })
          .update({ createdAt: daysAgo(50) });
        for (const [i, days] of [
          [0, 59],
          [1, 61]
        ]) {
          await tx('seriesTeamMembers')
            .where({ playerId: ids[i] })
            .update({ createdAt: daysAgo(days) });
        }
        await bench({ load: createLoad({ tx }) });
        const active = await tx('players')
          .where({ isActive: true })
          .pluck('id');
        assert.deepEqual(
          active.sort(),
          [ids[0], ids[2], ids[3], ids[4]].sort()
        );
      } finally {
        config.version = version;
      }
    }
  );
});

import assert from 'node:assert/strict';

import matchFixture from '#test-support/match-fixture.js';

matchFixture('match room', async ({ check, ids, createLoad }) => {
  const { default: issueGrant } = await import('#src/functions/issue-grant.js');
  const session = async (tx, index) => {
    const context = { load: createLoad({ tx }) };
    await issueGrant(context, ids[index]);
    return context.grant;
  };
  const currentGrant = {
    id: {},
    isRoomLocked: {},
    hasRoomPasscode: {},
    player: { id: {}, credits: {} }
  };
  const lockMatchRoom = { $: { passcode: '012345' } };

  await check(
    'a locked tablet can create, score, resume and cancel matches without account access',
    async ({ tx, run, balance }) => {
      const { secret, id } = await session(tx, 0);
      const tablet = query => run(null, { $: { grantKey: secret }, ...query });
      await assert.rejects(
        tablet({ lockMatchRoom: { $: { passcode: '123' } } }),
        /six-digit/
      );
      await tablet({ lockMatchRoom });
      const saved = await tx('grants').where({ id }).first();
      assert.notEqual(saved.roomPasscodeHash, '012345');
      assert.equal(saved.isRoomLocked, true);
      assert.deepEqual((await tablet({ currentGrant })).currentGrant, {
        id,
        isRoomLocked: true,
        hasRoomPasscode: true,
        player: null
      });

      for (const query of [
        { currentGrant: { secret: {} } },
        { players: { $: {}, credits: {} } },
        { player: { $: { id: ids[0] }, name: {} } },
        { activeGames: { _: 'market', credits: {} } },
        { lockMatchRoom },
        { updatePlayer: { $: { id: ids[0], name: 'Changed' } } },
        {
          createSeriesAndGame: {
            $: { players: ids.slice(0, 4).map(id => ({ id })) },
            series: { _: 'updatePlayer', $: { id: ids[0], name: 'Changed' } }
          }
        }
      ]) {
        await assert.rejects(tablet(query), /Unlock the match room/);
      }
      assert.equal((await tx('games')).length, 0);
      assert.equal(await balance(0), 30000);
      const {
        createSeriesAndGame: { createdGame, createdSeries }
      } = await tablet({
        createSeriesAndGame: {
          $: {
            bestOf: 3,
            players: ids
              .slice(0, 4)
              .map((id, i) => ({ id, team: Math.floor(i / 2) }))
          },
          createdGame: { id: {} },
          createdSeries: {
            id: {},
            teams: { id: {} },
            teamRecords: { wins: {}, losses: {}, headToHeadWins: {} }
          }
        }
      });
      const { teams } = createdSeries;
      const {
        completeGame: { createdGame: next }
      } = await tablet({
        completeGame: {
          $: {
            id: createdGame.id,
            winningTeamId: teams[0].id,
            losingTeamId: teams[1].id,
            winningTeamScore: 11,
            losingTeamScore: 8
          },
          createdGame: { id: {} }
        }
      });
      const { series } = await tablet({
        series: {
          $: { id: createdSeries.id },
          games: { id: {}, completedAt: {}, winningTeamScore: {} }
        }
      });
      assert.equal(series.games.length, 2);
      assert.equal(
        series.games.find(game => game.completedAt).winningTeamScore,
        11
      );
      await tablet({ deleteGame: { $: { id: next.id } } });
      assert.deepEqual(
        (await tablet({ activeGames: { id: {} } })).activeGames,
        []
      );
      await assert.rejects(
        tablet({ createGame: { $: { seriesId: createdSeries.id } } }),
        /already been completed/
      );
      assert.equal((await tablet({ currentGrant })).currentGrant.player, null);
    }
  );

  await check(
    'a passcode protects one session, limits attempts and rotates the key on unlock',
    async ({ tx, run }) => {
      const grant = await session(tx, 0);
      const other = await session(tx, 0);
      const spectator = await session(tx, 4);
      const withKey = (grantKey, query) =>
        run(null, { $: { grantKey }, ...query });
      const unlock = (passcode, lockOnReturn = true) => ({
        unlockMatchRoom: { $: { passcode, lockOnReturn } }
      });
      await assert.rejects(
        withKey(spectator.secret, { lockMatchRoom }),
        /admin/
      );
      await withKey(grant.secret, { lockMatchRoom });
      assert.equal(
        (await withKey(other.secret, { currentGrant })).currentGrant.player.id,
        ids[0]
      );
      for (let i = 0; i < 5; i++) {
        await assert.rejects(
          withKey(grant.secret, unlock('112345')),
          /Incorrect passcode/
        );
      }
      await assert.rejects(
        withKey(grant.secret, unlock('012345')),
        /Too many attempts/
      );
      await tx('grants')
        .where({ id: grant.id })
        .update({ roomRetryAt: new Date(0) });
      const { unlockMatchRoom: key } = await withKey(
        grant.secret,
        unlock('012345')
      );
      await assert.rejects(
        withKey(grant.secret, { currentGrant }),
        /Invalid grant key/
      );
      const { currentGrant: profile } = await withKey(key, { currentGrant });
      assert.equal(profile.hasRoomPasscode, true);
      assert.equal(profile.isRoomLocked, false);
      assert.equal(profile.player.id, ids[0]);
      await withKey(key, { lockMatchRoom: { $: {} } });
      assert.equal(
        (await withKey(key, { currentGrant })).currentGrant.player,
        null
      );
      const { unlockMatchRoom: reset } = await withKey(
        key,
        unlock('012345', false)
      );
      assert.equal(
        (await withKey(reset, { currentGrant })).currentGrant.hasRoomPasscode,
        false
      );
      await assert.rejects(
        withKey(reset, { lockMatchRoom: { $: {} } }),
        /six-digit/
      );
    }
  );

  await check(
    'records follow both teammates across sides and count completed series once',
    async ({ run, start, settle, tx }) => {
      const first = await start(3);
      await settle(first);
      const second = await tx('games')
        .where({ seriesId: first.id })
        .whereNull('completedAt')
        .first();
      await settle({ ...first, game: second.id });
      await settle(await start(1, [ids[0], ids[1], ids[4], ids[5]]));
      const canceled = await start();
      await run(0, { deleteGame: { $: { id: canceled.game } } });
      const reversed = await start(3, ids.slice(0, 4).reverse());
      const {
        series: { teamRecords }
      } = await run(4, {
        series: {
          $: { id: reversed.id },
          teamRecords: { teamId: {}, wins: {}, losses: {}, headToHeadWins: {} }
        }
      });
      assert.deepEqual(
        reversed.teams.map(t => teamRecords.find(r => r.teamId === t.id)),
        [
          {
            teamId: reversed.teams[0].id,
            wins: 0,
            losses: 1,
            headToHeadWins: 0
          },
          {
            teamId: reversed.teams[1].id,
            wins: 2,
            losses: 0,
            headToHeadWins: 1
          }
        ]
      );
    }
  );
});

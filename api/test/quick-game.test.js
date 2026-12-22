import assert from 'node:assert/strict';
import test from 'node:test';

const { env } = process;

test(
  'Slack quick games',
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
      SLACK_WEBHOOK_URL: '',
      SLACK_BOT_TOKEN: ''
    });

    const { default: db } = await import('#src/constants/db.js');
    const { default: createId } = await import('#src/functions/create-id.js');
    const { default: applyEvent } = await import('#src/slack/apply-event.js');
    const fixture = await db.transaction();
    t.after(async () => {
      await fixture.rollback();
      await db.destroy();
    });

    for (const table of [
      'players',
      'seasons',
      'series',
      'seriesTeams',
      'seriesTeamMembers',
      'games',
      'quickGameLobbies',
      'quickGameMembers'
    ]) {
      await fixture.raw(
        'create temporary table ?? (like public.?? including defaults including indexes) on commit drop',
        [table, table]
      );
    }
    const createdAt = new Date();
    await fixture('seasons').insert({
      id: createId(),
      season: 1,
      createdAt,
      endsAt: new Date(Date.now() + 86400000)
    });
    const players = Array.from({ length: 5 }, (_, index) => ({
      id: createId(),
      name: 'Player ' + index,
      emailAddress: index + '@example.test',
      passwordHash: 'fixture',
      elo: 1000,
      points: 0,
      isActive: true,
      isAdmin: false,
      isSuperAdmin: false,
      credits: 1000,
      createdAt
    }));
    await fixture('players').insert(players);
    const channelId = createId();
    const teamId = createId();
    const apply = (index, event = {}) =>
      fixture.transaction(tx =>
        applyEvent({
          tx,
          player: players[index],
          event: {
            teamId,
            channelId,
            userId: 'U' + index,
            action: 'join',
            lobbyId: null,
            createdAt: new Date(),
            ...event
          }
        })
      );
    const members = lobbyId => fixture('quickGameMembers').where({ lobbyId });

    await t.test(
      'scopes joins by workspace and channel and empties on the last leave',
      async () => {
        const lobby = await apply(0, { createdAt });
        assert.equal(lobby.status, 'open');
        assert.equal(lobby.dirty, true);
        assert.equal(lobby.expiresAt.getTime() - createdAt.getTime(), 1800000);
        const otherTeam = await apply(0, { teamId: createId() });
        const otherChannel = await apply(0, { channelId: createId() });
        assert.notEqual(lobby.id, otherTeam.id);
        assert.notEqual(lobby.id, otherChannel.id);
        await assert.rejects(apply(1, { lobbyId: otherTeam.id }), /closed/);
        await assert.rejects(apply(0), /already joined/);
        await assert.rejects(
          apply(0, { userId: 'OtherUser' }),
          /already joined/
        );
        await assert.rejects(apply(1, { userId: 'U0' }), /already joined/);
        await assert.rejects(apply(1, { action: 'leave' }), /not in/);
        const second = await apply(1, { lobbyId: lobby.id });
        assert.equal(second.id, lobby.id);
        assert.deepEqual(second.expiresAt, lobby.expiresAt);
        await apply(0, { action: 'leave' });
        assert.deepEqual(await members(lobby.id).pluck('playerId'), [
          players[1].id
        ]);
        const closed = await apply(1, { action: 'leave', lobbyId: lobby.id });
        assert.equal(closed.status, 'empty');
        assert.equal((await members(lobby.id)).length, 0);
        await assert.rejects(apply(1, { action: 'leave' }), /no open/);
        await assert.rejects(apply(1, { lobbyId: lobby.id }), /closed/);
      }
    );

    await t.test(
      'expires old lobbies and rejects late buttons without touching a replacement',
      async () => {
        const old = await apply(0);
        await fixture('quickGameLobbies')
          .where({ id: old.id })
          .update({ expiresAt: new Date(Date.now() - 1000), dirty: false });
        await assert.rejects(apply(2, { lobbyId: old.id }), /closed/);
        const next = await apply(1);
        assert.notEqual(next.id, old.id);
        const expired = await fixture('quickGameLobbies')
          .where({ id: old.id })
          .first();
        assert.equal(expired.status, 'expired');
        assert.equal(expired.dirty, true);
        await assert.rejects(
          apply(1, { action: 'leave', lobbyId: old.id }),
          /closed/
        );
        await assert.rejects(
          apply(2, { createdAt: new Date(Date.now() - 1900000) }),
          /expired/
        );
        assert.deepEqual(await members(next.id).pluck('playerId'), [
          players[1].id
        ]);
        await apply(1, { action: 'leave' });
      }
    );

    await t.test(
      'a fourth unique join starts exactly one random best-of-three and records both sides',
      async () => {
        const { id: lobbyId } = await apply(0);
        const lock = await db.raw(
          'select pg_try_advisory_xact_lock(hashtextextended(?, 0)) as acquired',
          [`quick-game:${teamId}:${channelId}`]
        );
        assert.equal(lock.rows[0].acquired, false);
        await apply(1);
        await apply(2, { lobbyId });
        await assert.rejects(apply(1, { lobbyId }), /already joined/);
        assert.equal((await fixture('series')).length, 0);
        const started = await apply(3, { lobbyId });
        assert.equal(started.status, 'started');
        assert.equal(started.dirty, true);
        await assert.rejects(apply(4, { lobbyId }), /closed/);
        await assert.rejects(apply(2, { lobbyId, action: 'leave' }), /closed/);
        assert.equal((await fixture('series')).length, 1);
        assert.equal((await fixture('series').first()).bestOf, 3);
        assert.deepEqual(await fixture('games').pluck('seriesId'), [
          started.seriesId
        ]);
        const teams = (
          await fixture('seriesTeams')
            .where({ seriesId: started.seriesId })
            .pluck('id')
        ).sort();
        assert.equal(teams.length, 2);
        for (const [team, seriesTeamId] of teams.entries()) {
          const actual = await members(lobbyId)
            .where({ team })
            .pluck('playerId');
          const expected = await fixture('seriesTeamMembers')
            .where({ seriesTeamId })
            .pluck('playerId');
          assert.equal(actual.length, 2);
          assert.deepEqual(actual.sort(), expected.sort());
        }
        assert.deepEqual(
          (await members(lobbyId).pluck('playerId')).sort(),
          players
            .slice(0, 4)
            .map(p => p.id)
            .sort()
        );
      }
    );
  }
);

import assert from 'node:assert/strict';

import matchFixture from '#test-support/match-fixture.js';

Object.assign(process.env, {
  SLACK_TEAM_ID: 'T1',
  SLACK_BOT_TOKEN: 'fixture',
  APP_URL: 'https://example.test'
});

matchFixture(
  'Slack quick game announcements',
  async ({ check, createId, ids }) => {
    const { default: processQueue } = await import(
      '#src/slack/process-queue.js'
    );
    const minute = 60000;
    const scenario = (name, verify) =>
      check(name, async ({ tx, mock, run }) => {
        for (const table of [
          'quickGameEvents',
          'quickGameLobbies',
          'quickGameMembers',
          'slackAccounts'
        ]) {
          await tx.raw(
            'create temporary table ?? (like public.?? including defaults including indexes) on commit drop',
            [table, table]
          );
        }
        mock.timers.enable({ apis: ['Date'], now: Date.now() });
        const posts = [];
        const edits = [];
        const failures = [];
        const logged = mock.method(globalThis.console, 'error', () => {});
        mock.method(globalThis, 'fetch', async (url, options) => {
          if (url.pathname === '/api/users.info') {
            const id = url.searchParams.get('user');
            return globalThis.Response.json({
              ok: true,
              user: {
                id,
                team_id: 'T1',
                is_email_confirmed: true,
                profile: { email: id.slice(1) + '@example.test' }
              }
            });
          }
          const body = JSON.parse(options.body);
          if (url.pathname === '/api/chat.postMessage') {
            posts.push(body);
            if (failures.length) return failures.shift();
          }
          if (url.pathname === '/api/chat.update') edits.push(body);
          return globalThis.Response.json({
            ok: true,
            ts: body.ts ?? '100.001'
          });
        });
        const poll = () => processQueue(tx);
        const enqueue = (index, action = 'join', overrides) =>
          tx('quickGameEvents').insert({
            id: createId(),
            teamId: 'T1',
            channelId: 'C1',
            userId: 'U' + index,
            action,
            createdAt: new Date(),
            ...overrides
          });
        const act = async (...args) => {
          await enqueue(...args);
          await poll();
        };
        const advance = ms => mock.timers.tick(ms);
        const lobby = () =>
          tx('quickGameLobbies')
            .where({ teamId: 'T1', channelId: 'C1' })
            .first();
        await verify({
          tx,
          run,
          poll,
          enqueue,
          act,
          advance,
          lobby,
          posts,
          edits,
          failures,
          logged
        });
      });

    await scenario(
      'reminds once ten minutes after the latest successful join, using the current count',
      async ({ act, advance, lobby, poll, posts, edits }) => {
        await act(0);
        const first = await lobby();
        assert.equal(first.announcementAt - first.createdAt, 10 * minute);
        assert.equal(posts[0].blocks[0].type, 'header');
        advance(6 * minute);
        await act(1, 'join', { lobbyId: first.id });
        assert.equal(
          (await lobby()).announcementAt - first.createdAt,
          16 * minute
        );
        advance(4 * minute);
        await act(1);
        assert.equal(posts.length, 1);
        advance(5 * minute);
        await act(0, 'leave');
        assert.equal(edits.length, 2);
        advance(minute - 1);
        await poll();
        assert.equal(posts.length, 1);
        advance(1);
        await poll();
        assert.equal(posts[1].text, 'Need 3 players');
        assert.equal(posts[1].channel, 'C1');
        assert.equal(posts[1].ts, undefined);
        assert.equal((await lobby()).messageTs, '100.001');
        await poll();
        assert.equal(posts.length, 2);
        await act(2);
        advance(10 * minute);
        await poll();
        assert.equal(posts[2].text, 'Need 2 players');
        assert.notEqual(posts[2].client_msg_id, posts[1].client_msg_id);
        assert.equal(edits.at(-1).ts, '100.001');
        advance(minute);
        await poll();
        assert.equal(posts.length, 3);
      }
    );

    await scenario(
      'posts one start message with the four final Slack IDs grouped by team',
      async ({ tx, act, advance, lobby, poll, posts, edits }) => {
        for (const i of [0, 1, 2]) await act(i);
        advance(10 * minute);
        await poll();
        assert.equal(posts[1].text, 'Need 1 player');
        await act(1, 'leave');
        await act(3);
        await act(4);
        const started = await lobby();
        assert.equal(started.status, 'started');
        assert.ok(
          await tx('games').where({ seriesId: started.seriesId }).first()
        );
        const members = await tx('quickGameMembers').where({
          lobbyId: started.id
        });
        const message = posts[2];
        assert.equal(message.channel, 'C1');
        assert.equal(message.mrkdwn, true);
        assert.match(message.text, /^Match started! /);
        assert.equal(message.text.match(/\(50%\)/g).length, 2);
        assert.doesNotMatch(message.text, /bet=true/);
        assert.doesNotMatch(JSON.stringify(edits.at(-1).blocks), /bet=true/);
        assert.deepEqual(message.text.match(/<@U\d>/g).sort(), [
          '<@U0>',
          '<@U2>',
          '<@U3>',
          '<@U4>'
        ]);
        const sides = message.text.split(' vs. ');
        for (const member of members) {
          assert.ok(sides[member.team].includes(`<@${member.slackUserId}>`));
        }
        assert.ok(edits.at(-1).text.includes('Match started'));
        advance(11 * minute);
        await poll();
        assert.equal(posts.length, 3);
      }
    );

    await scenario(
      'shows the ranked series odds and a direct bet link on both messages',
      async ({ tx, run, act, posts, edits, lobby }) => {
        await tx('players').where({ id: ids[0] }).update({ elo: 1450 });
        for (const i of [0, 1, 2, 3]) await act(i);
        const { seriesId, startOdds } = await lobby();
        const { series } = await run(5, {
          series: {
            $: { id: seriesId },
            bettingStatus: {},
            teams: { odds: {}, players: { id: {} } }
          }
        });
        assert.equal(series.bettingStatus, 'open');
        assert.deepEqual(
          startOdds,
          series.teams.map(team => team.odds)
        );
        assert.notEqual(startOdds[0], 0.5);
        const start = posts.at(-1);
        const edit = edits.at(-1);
        const link = `<https://example.test/profile?bet=true&seriesId=${seriesId}|Place your bets>`;
        assert.ok(start.text.endsWith(link));
        assert.equal(edit.blocks.at(-1).text.text, link);
        for (const [i, team] of series.teams.entries()) {
          const percent = `(${Math.round(team.odds * 100)}%)`;
          const side = start.text.split(' vs. ')[i];
          assert.ok(side.includes(percent));
          assert.ok(edit.blocks[1].fields[i].text.includes(percent));
          for (const member of team.players) {
            assert.ok(side.includes(`<@U${ids.indexOf(member.id)}>`));
          }
        }
        assert.equal(posts.length, 2);
      }
    );

    await scenario(
      'a delayed start alert keeps the opening odds and omits a closed bet link',
      async ({ tx, act, advance, posts, poll, failures }) => {
        for (const i of [0, 1, 2]) await act(i);
        failures.push(
          globalThis.Response.json({ ok: false, error: 'internal_error' })
        );
        await act(3);
        const initial = posts.at(-1);
        assert.match(initial.text, /Place your bets/);
        await tx('players').where({ id: ids[0] }).update({ elo: 1800 });
        advance(6 * minute);
        await poll();
        const retry = posts.at(-1);
        assert.equal(retry.text, initial.text.split('\n')[0]);
        assert.equal(retry.client_msg_id, initial.client_msg_id);
        assert.doesNotMatch(retry.text, /bet=true/);
      }
    );

    await scenario(
      'ignores empty and expired lobbies and events for other workspaces',
      async ({ act, advance, poll, posts, edits }) => {
        await act(0);
        await act(0, 'leave');
        await act(1, 'join', { channelId: 'C2' });
        await act(2, 'join', { teamId: 'T2' });
        advance(30 * minute);
        await poll();
        assert.equal(posts.length, 2);
        assert.match(edits[0].text, /Lobby closed/);
        assert.match(edits[1].text, /Time expired/);
      }
    );

    await scenario(
      'defers a due reminder while a fourth join is queued',
      async ({ act, enqueue, advance, poll, posts }) => {
        for (const i of [0, 1, 2]) await act(i);
        advance(10 * minute - 1);
        await enqueue(2);
        advance(1);
        await enqueue(3);
        await poll();
        assert.equal(posts.length, 1);
        await poll();
        assert.equal(posts.length, 2);
        assert.match(posts[1].text, /^Match started!/);
      }
    );

    await scenario(
      'retries independently of the roster while honoring Slack rate limits',
      async ({ act, advance, poll, posts, edits, failures, logged }) => {
        await act(0);
        failures.push(
          new globalThis.Response(null, {
            status: 429,
            headers: { 'Retry-After': '30' }
          })
        );
        advance(10 * minute);
        await poll();
        advance(29999);
        await poll();
        assert.equal(posts.length, 2);
        advance(1);
        await poll();
        assert.equal(posts.length, 3);
        assert.ok(posts[1].client_msg_id);
        assert.deepEqual(posts[1], posts[2]);
        assert.equal(logged.mock.callCount(), 1);
        assert.equal(edits.length, 0);
        advance(10 * minute);
        await poll();
        assert.equal(posts.length, 3);
      }
    );

    await scenario(
      'drops a pending start alert when the match has already been canceled',
      async ({
        tx,
        run,
        act,
        advance,
        poll,
        posts,
        failures,
        lobby,
        logged
      }) => {
        for (const i of [0, 1, 2]) await act(i);
        failures.push(
          globalThis.Response.json({ ok: false, error: 'internal_error' })
        );
        await act(3);
        const { seriesId } = await lobby();
        const { id } = await tx('games').where({ seriesId }).first();
        await run(0, { deleteGame: { $: { id } } });
        advance(2 * minute);
        await poll();
        assert.equal(posts.length, 2);
        assert.equal((await lobby()).announcementAt, null);
        assert.equal(logged.mock.callCount(), 1);
      }
    );
  }
);

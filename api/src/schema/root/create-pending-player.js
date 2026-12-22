import { execute } from 'pave';

import config from '#src/config.js';
import modifiers from '#src/constants/modifiers.js';
import PublicError from '#src/constants/public-error.js';
import createId from '#src/functions/create-id.js';
import groupBy from '#src/functions/group-by.js';
import indexBy from '#src/functions/index-by.js';
import postToSlack from '#src/functions/post-to-slack.js';
import titleize from '#src/functions/titleize.js';
import unique from '#src/functions/unique.js';
import schema from '#src/schema/index.js';

const { console, URLSearchParams } = globalThis;

const { appUrl } = config.jtspike;

export default {
  type: 'root',
  input: {
    object: {
      modifier: {
        nullable: {
          oneOf: {
            static: 'modifier',
            random: { type: 'constant', typeInput: 'random' }
          },
          resolveType: value => value
        }
      },
      players: {
        arrayOf: { object: { id: 'id', team: { nullable: 'integer' } } },
        defaultValue: [],
        maxLength: 4
      }
    },
    validate: ({ value }) => {
      const hasTeams = value.players.some(({ team }) => team != null);
      if (hasTeams) {
        const teams = unique(value.players.map(({ team }) => team));
        if (teams.length !== 2) {
          throw new PublicError('There must be two teams');
        }
      }

      const playerIds = unique(value.players.map(({ id }) => id));
      if (playerIds.length !== value.players.length) {
        throw new PublicError('Players must be unique');
      }

      return value;
    }
  },
  resolve: async ({
    context,
    context: { load },
    input: { modifier, players }
  }) => {
    if (players.length === 4) {
      return await execute({
        query: { createSeriesAndGame: { $: { modifier, players } } },
        context,
        schema,
        type: 'root'
      });
    }

    if (
      (
        await load.tx
          .select()
          .from('players')
          .whereIn(
            'id',
            _players.map(({ id }) => id)
          )
      ).length !== players.length
    ) {
      throw new PublicError('Players do not exist');
    }

    modifier = modifier
      ? modifier === 'random'
        ? modifiers[Math.floor(Math.random() * modifiers.length)]
        : modifier
      : null;

    const created = await load.tx
      .insert(
        players.map(player => ({
          modifier,
          id: createId(),
          playerId: player.id,
          team: player.team,
          createdAt: new Date()
        }))
      )
      .into('pendingPlayers')
      .returning('*');

    const playerById = indexBy(
      await load.tx
        .select('id', 'name')
        .from('players')
        .whereIn(
          'id',
          players.map(({ id }) => id)
        ),
      'id'
    );
    try {
      const teamed = groupBy(players, 'team');
      await postToSlack({
        subject:
          Object.values(teamed).length > 1
            ? fullPlayers
                .map(
                  (players, i) =>
                    `${players.map(({ name }) => name).join(' & ')}`
                )
                .join(' vs ') +
              ` [${modifier ? titleize(modifier) : 'Competitive'}]`
            : players.length === 3
              ? `${playerById[players[0].id].name}, ${playerById[players[1].id].name} and ${playerById[players[2].id].name}`
              : Object.values(playerById)
                  .map(({ name }) => name)
                  .join(' & '),
        title: `*NEW QG*`,
        linkText: 'Join QG',
        linkUrl: `${appUrl}/profile?${new URLSearchParams({ joinGame: true, pendingPlayerId: created[0].id })}`
      });
    } catch (er) {
      console.log('Error sending slack message', er);
    }
  }
};

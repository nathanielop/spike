export default {
  up: async tx => {
    await tx.schema
      .createTable('quickGameEvents', t => {
        t.text('id').primary();
        t.text('teamId').notNullable();
        t.text('channelId').notNullable();
        t.text('userId').notNullable();
        t.text('action').notNullable();
        t.text('lobbyId');
        t.datetime('createdAt').notNullable();
        t.datetime('processedAt');
        t.datetime('retryAt');
        t.integer('attempts').notNullable().defaultTo(0);
        t.index(['processedAt', 'createdAt']);
      })
      .createTable('quickGameLobbies', t => {
        t.text('id').primary();
        t.text('teamId').notNullable();
        t.text('channelId').notNullable();
        t.text('status').notNullable().defaultTo('open');
        t.datetime('createdAt').notNullable();
        t.datetime('expiresAt').notNullable();
        t.text('messageTs');
        t.text('seriesId').unique().references('series.id').onDelete('CASCADE');
        t.boolean('dirty').notNullable().defaultTo(true);
        t.datetime('retryAt');
        t.integer('attempts').notNullable().defaultTo(0);
        t.index(['status', 'expiresAt']);
      })
      .createTable('quickGameMembers', t => {
        t.text('lobbyId')
          .notNullable()
          .references('quickGameLobbies.id')
          .onDelete('CASCADE');
        t.text('playerId')
          .notNullable()
          .references('players.id')
          .onDelete('CASCADE');
        t.text('slackUserId').notNullable();
        t.datetime('createdAt').notNullable();
        t.integer('team');
        t.primary(['lobbyId', 'playerId']);
        t.unique(['lobbyId', 'slackUserId']);
      });
    await tx.raw(
      `create unique index "quickGameChannel" on "quickGameLobbies" ("teamId", "channelId") where status = 'open'`
    );
  },
  down: async tx =>
    await tx.schema
      .dropTable('quickGameMembers')
      .dropTable('quickGameLobbies')
      .dropTable('quickGameEvents')
};

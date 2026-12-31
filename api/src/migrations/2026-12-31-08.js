export default {
  up: async tx => {
    await tx.schema.createTable('newYearRewards', table => {
      table
        .text('playerId')
        .primary()
        .references('players.id')
        .onDelete('CASCADE');
      table.datetime('expiresAt').notNullable();
      table.datetime('claimedAt');
    });
    await tx.raw(`
      insert into "newYearRewards" ("playerId", "expiresAt")
      select id, statement_timestamp() + interval '7 days' from players
    `);
  }
};

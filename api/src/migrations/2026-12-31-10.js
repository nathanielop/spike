export default {
  up: async tx => {
    await tx.schema.alterTable('newYearRewards', table => {
      table.text('drop').notNullable().defaultTo('original');
      table.dropPrimary();
      table.primary(['playerId', 'drop']);
    });
    await tx.raw(`
      insert into "newYearRewards" ("playerId", "drop", "expiresAt")
      select id, 'market', statement_timestamp() + interval '7 days' from players
    `);
  }
};

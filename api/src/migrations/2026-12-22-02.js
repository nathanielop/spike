export default {
  up: async tx => {
    await tx.schema.table('bets', t => {
      t.integer('quotedProfit');
      t.boolean('isBoosted').notNullable().defaultTo(false);
      t.index(['playerId', 'createdAt']);
    });
  },
  down: async tx => {
    await tx.schema.table('bets', t => {
      t.dropIndex(['playerId', 'createdAt']);
      t.dropColumn('isBoosted');
      t.dropColumn('quotedProfit');
    });
  }
};

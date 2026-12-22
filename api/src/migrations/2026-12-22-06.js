export default {
  up: tx =>
    tx.schema.createTable('casinoRounds', t => {
      t.increments('id');
      t.text('playerId')
        .notNullable()
        .references('players.id')
        .onDelete('CASCADE');
      t.text('version').notNullable();
      t.text('game').notNullable();
      t.integer('amount').notNullable();
      t.integer('payout');
      t.jsonb('details').notNullable();
      t.datetime('createdAt').notNullable().defaultTo(tx.fn.now());
      t.index(['playerId', 'id']);
    }),
  down: tx => tx.schema.dropTable('casinoRounds')
};

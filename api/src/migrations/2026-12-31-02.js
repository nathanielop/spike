import replaySharePrices from '#src/functions/replay-share-prices.js';

export default {
  up: async tx => {
    await tx.schema
      .alterTable('players', table => {
        table
          .integer('sharePrice')
          .notNullable()
          .defaultTo(100)
          .checkPositive();
      })
      .createTable('sharePrices', table => {
        table.increments('id');
        table
          .text('playerId')
          .notNullable()
          .references('players.id')
          .onDelete('CASCADE');
        table
          .text('gameId')
          .notNullable()
          .references('games.id')
          .onDelete('CASCADE');
        table.integer('previousPrice').notNullable().checkPositive();
        table.integer('price').notNullable().checkPositive();
        table.integer('margin').notNullable();
        table.double('expectedMargin').notNullable();
        table.boolean('isReconstructed').notNullable().defaultTo(false);
        table.datetime('createdAt').notNullable().defaultTo(tx.fn.now());
        table.unique(['playerId', 'gameId']);
        table.index(['playerId', 'createdAt', 'id']);
      })
      .createTable('shareTrades', table => {
        table.increments('id');
        table
          .text('ownerId')
          .notNullable()
          .references('players.id')
          .onDelete('CASCADE');
        table
          .text('playerId')
          .notNullable()
          .references('players.id')
          .onDelete('CASCADE');
        table.integer('shares').notNullable();
        table.integer('price').notNullable().checkPositive();
        table.datetime('createdAt').notNullable().defaultTo(tx.fn.now());
        table.check('shares <> 0');
        table.index(['ownerId', 'id']);
        table.index(['ownerId', 'playerId']);
      });
    await replaySharePrices(tx);
  },
  down: tx =>
    tx.schema
      .dropTable('shareTrades')
      .dropTable('sharePrices')
      .alterTable('players', table => table.dropColumn('sharePrice'))
};

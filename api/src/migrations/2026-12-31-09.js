import departments from '#src/constants/departments.js';
import replayFundPrices from '#src/functions/replay-fund-prices.js';

export default {
  up: async tx => {
    await tx.schema.alterTable('players', table => {
      table.enu('department', Object.values(departments));
    });
    await tx.raw(
      'alter table "shareTrades" drop constraint no_self_share_trade'
    );
    for (const name of ['shareTrades', 'optionPositions']) {
      await tx.raw('alter table ?? alter column "playerId" drop not null', [
        name
      ]);
      await tx.schema.alterTable(name, table => {
        table.text('fundSymbol');
        table.check(
          'num_nonnulls("playerId", "fundSymbol") = 1',
          [],
          name + '_one_underlying'
        );
        table.index(['fundSymbol', 'ownerId']);
        table.index(['createdAt', 'id']);
        if (name === 'optionPositions') {
          table.index(['status', 'closedAt', 'id']);
        }
      });
    }
    await tx.raw(
      'create index player_game_prices on "sharePrices" ("playerId", id desc) where "gameId" is not null'
    );
    await tx.schema.createTable('fundPrices', table => {
      table.increments('id');
      table.text('symbol').notNullable();
      table
        .text('gameId')
        .notNullable()
        .references('games.id')
        .onDelete('CASCADE');
      table.bigInteger('level').notNullable().checkPositive();
      table.integer('price').notNullable().checkPositive();
      table.integer('previousPrice').notNullable().checkPositive();
      table.datetime('createdAt').notNullable().defaultTo(tx.fn.now());
      table.boolean('isReconstructed').notNullable().defaultTo(false);
      table.unique(['symbol', 'gameId']);
      table.index(['symbol', 'id']);
    });
    await replayFundPrices(tx);
  }
};

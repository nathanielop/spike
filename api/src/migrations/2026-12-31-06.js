import closeMarketPositions from '#src/functions/close-market-positions.js';
import notifyGameChange from '#src/functions/notify-game-change.js';
import repriceShareHistory from '#src/functions/reprice-share-history.js';

export default {
  up: async tx => {
    await tx.raw(
      'lock table players, "optionPositions", "shareTrades", "sharePrices" in exclusive mode'
    );
    await tx.schema
      .alterTable('players', table => {
        table.bigInteger('sharesOutstanding').notNullable().defaultTo(0);
        table.check(
          '"sharesOutstanding" >= 0',
          [],
          'nonnegative_shares_outstanding'
        );
      })
      .alterTable('shareTrades', table => {
        table.boolean('isRepricingSale').notNullable().defaultTo(false);
        table.bigInteger('total').checkPositive();
        table.check(
          'total is null or "ownerId" <> "playerId"',
          [],
          'no_self_share_trade'
        );
      })
      .alterTable('optionPositions', table => {
        table.boolean('isRepricingSale').notNullable().defaultTo(false);
      })
      .alterTable('sharePrices', table => {
        table.integer('priceBeforeRepricing');
        table
          .integer('tradeId')
          .unique()
          .references('shareTrades.id')
          .onDelete('CASCADE');
        table.check(
          'num_nonnulls("gameId", "tradeId") = 1',
          [],
          'single_price_source'
        );
      });
    await tx.raw(
      'alter table "sharePrices" alter column "gameId" drop not null'
    );
    await closeMarketPositions(tx);
    await tx.schema.alterTable('optionPositions', table => {
      table.check(
        `status <> 'open' or "ownerId" <> "playerId"`,
        [],
        'no_self_option'
      );
    });
    await repriceShareHistory(tx);
    await notifyGameChange(tx);
  }
};

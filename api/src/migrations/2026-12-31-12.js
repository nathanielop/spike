import funds from '#src/constants/funds.js';
import createLoad from '#src/functions/create-load.js';
import createWork from '#src/functions/create-work.js';
import rebalanceFunds from '#src/functions/rebalance-funds.js';

export default {
  up: async tx => {
    await tx.schema
      .createTable('fundPortfolios', table => {
        table.text('symbol').primary();
        table.bigInteger('supply').notNullable().defaultTo(0);
        table.check('supply >= 0');
        table.integer('revision').notNullable().defaultTo(0);
        table.datetime('rebalancedAt');
      })
      .createTable('fundHoldings', table => {
        table.text('symbol').notNullable().references('fundPortfolios.symbol');
        table.text('playerId').notNullable().references('players.id');
        table.double('weight').notNullable();
        table.double('score');
        table.bigInteger('microsPerShare').notNullable().checkPositive();
        table.primary(['symbol', 'playerId']);
        table.check('weight > 0 and weight <= 1');
      })
      .createTable('fundOrders', table => {
        table.increments('id');
        table.text('symbol').notNullable().references('fundPortfolios.symbol');
        table.text('playerId').notNullable().references('players.id');
        table.integer('tradeId').references('shareTrades.id');
        table.bigInteger('micros').notNullable();
        table.bigInteger('demand').notNullable();
        table.integer('gamePrice').notNullable().checkPositive();
        table.bigInteger('premium').notNullable();
        table.datetime('createdAt').notNullable().defaultTo(tx.fn.now());
        table.check('micros <> 0 and premium >= 0');
        table.index(['symbol', 'id']);
        table.index(['createdAt']);
      });
    await tx.raw(
      'alter table "sharePrices" drop constraint single_price_source'
    );
    await tx.schema.alterTable('sharePrices', table => {
      table.integer('fundOrderId').unique().references('fundOrders.id');
      table.check(
        'num_nonnulls("gameId", "tradeId", "fundOrderId") = 1',
        [],
        'single_price_source'
      );
    });
    await tx('fundPortfolios').insert(
      Object.keys(funds).map(symbol => ({ symbol }))
    );
    await rebalanceFunds(tx);
    await createWork({ type: 'rebalanceFunds', load: createLoad({ tx }) });
  }
};

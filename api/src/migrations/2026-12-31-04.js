export default {
  up: tx =>
    tx.schema.createTable('optionPositions', table => {
      table.increments('id');
      table.text('ownerId').notNullable().references('players.id');
      table.text('playerId').notNullable().references('players.id');
      table.text('kind').notNullable();
      table.integer('strike').notNullable().checkPositive();
      table.integer('shortStrike').checkPositive();
      table.integer('games').notNullable();
      table.integer('remaining').notNullable();
      table.integer('quantity').notNullable().checkPositive();
      table.integer('ask').notNullable().checkPositive();
      table.integer('maxPayout').notNullable();
      table.integer('entryPrice').notNullable().checkPositive();
      table.double('entryIv').notNullable().checkPositive();
      table.text('status').notNullable().defaultTo('open');
      table.bigInteger('payout');
      table.integer('closePrice').checkPositive();
      table.datetime('createdAt').notNullable().defaultTo(tx.fn.now());
      table.datetime('closedAt');
      table.check('games in (3, 5, 10) and remaining between 0 and games');
      table.check('ask < "maxPayout"');
      table.check(`
        (kind in ('call', 'put') and "shortStrike" is null)
        or (kind = 'callSpread' and "shortStrike" is not null and "shortStrike" > strike)
        or (kind = 'putSpread' and "shortStrike" is not null and "shortStrike" < strike)
      `);
      table.check(`
        (status = 'open' and remaining > 0 and "closedAt" is null and payout is null and "closePrice" is null)
        or (((status = 'expired' and remaining = 0) or (status = 'sold' and remaining > 0))
          and "closedAt" is not null and "closePrice" is not null and payout is not null
          and payout between 0 and "maxPayout"::bigint * quantity)
      `);
      table.index(['ownerId', 'id']);
      table.index(['playerId', 'status', 'id']);
    }),
  down: tx => tx.schema.dropTable('optionPositions')
};

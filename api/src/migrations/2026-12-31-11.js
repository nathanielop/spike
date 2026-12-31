export default {
  up: async tx => {
    await tx.schema.createTable('marketTrader', table => {
      table.integer('id').primary();
      table.check('id = 1');
      table.datetime('nextReviewAt').notNullable();
    });
    await tx('marketTrader').insert({
      id: 1,
      nextReviewAt: tx.raw("now() + (30 + random()*60) * interval '1 second'")
    });
    await tx.schema.alterTable('players', table => {
      table.integer('houseShares').notNullable().defaultTo(0);
      table.datetime('lastHouseTrade');
      table.check(
        '"houseShares" between 0 and 10 and "houseShares" <= "sharesOutstanding"',
        [],
        'bounded_house_shares'
      );
      table.index(['isActive', 'lastHouseTrade']);
    });
    await tx.raw(
      'alter table "shareTrades" alter column "ownerId" drop not null'
    );
    await tx.schema.alterTable('shareTrades', table => {
      table.boolean('isHouse').notNullable().defaultTo(false);
      table.check(
        '("isHouse" and "ownerId" is null and "playerId" is not null and abs(shares::bigint) = 1 and total is not null) or (not "isHouse" and "ownerId" is not null)',
        [],
        'valid_house_trade'
      );
    });
  }
};

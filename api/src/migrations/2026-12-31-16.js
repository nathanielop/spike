export default {
  up: async tx => {
    await tx.schema.alterTable('players', table => {
      table.integer('housePremium').notNullable().defaultTo(0);
    });
    await tx('players')
      .where('houseShares', '>', 0)
      .update({ housePremium: tx.ref('houseShares') });
    await tx.raw('alter table players drop constraint bounded_house_shares');
    await tx.schema.alterTable('players', table => {
      table.check(
        `"houseShares" between 0 and 100 and "houseShares" <= "sharesOutstanding"
        and "housePremium" between 0 and 10
        and "housePremium" <= "houseShares"
        and ("housePremium"=0) = ("houseShares"=0)`,
        [],
        'bounded_house_shares'
      );
    });
    await tx.raw('alter table "shareTrades" drop constraint valid_house_trade');
    await tx.schema.alterTable('shareTrades', table => {
      table.check(
        `
        (not "isHouse" and "ownerId" is not null) or (
          "isHouse" and "ownerId" is null and total is not null and not "isRepricingSale" and (
            ("playerId" is not null and abs(shares::bigint) between 1 and 100
              and ((shares>0 and total=shares::bigint*price)
                or (shares<0 and total % shares = 0 and total / (-shares::bigint) - price between 1 and 10)))
            or ("fundSymbol" is not null and "fundSymbol"='TOTAL' and shares>0 and total>=shares::bigint*price)
          )
        )
      `,
        [],
        'valid_house_trade'
      );
    });
  }
};

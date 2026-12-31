import getMarketCutoff from '#src/functions/get-market-cutoff.js';

export default {
  up: async tx => {
    await tx.schema.createTable('creditFlows', table => {
      table.bigIncrements('id');
      table
        .enu('source', ['match', 'daily', 'season', 'store', 'bets', 'casino'])
        .notNullable();
      table.bigInteger('amount').notNullable();
      table
        .datetime('createdAt')
        .notNullable()
        .defaultTo(tx.raw('statement_timestamp()'));
      table.datetime('settledAt');
      table.check(`(source in ('match','daily','season') and amount>0)
        or (source='store' and amount<0) or (source in ('bets','casino') and amount<>0)`);
    });
    await tx.raw(
      'create index pending_credit_flows on "creditFlows" ("createdAt") where "settledAt" is null'
    );
    await tx.schema.createTable('creditSupply', table => {
      table.datetime('asOf').primary();
      table.double('level').notNullable().defaultTo(100);
      table.integer('activePlayers').notNullable();
      table.double('perPlayer').notNullable();
      table.bigInteger('net').notNullable().defaultTo(0);
      table.bigInteger('issued').notNullable().defaultTo(0);
      table.double('growth').notNullable().defaultTo(0);
      table.bigInteger('reserveCents').notNullable().defaultTo(0);
      table.bigInteger('reserveShares').notNullable().defaultTo(0);
      table.integer('tradeId').unique().references('shareTrades.id');
      table.check(`level >= 100 and "activePlayers" >= 0 and "perPlayer" >= 0 and issued >= 0
        and "reserveCents" >= 0 and "reserveShares" >= 0`);
    });
    await tx.raw('alter table "shareTrades" drop constraint valid_house_trade');
    await tx.schema.alterTable('shareTrades', table => {
      table.check(
        `
        (not "isHouse" and "ownerId" is not null) or (
          "isHouse" and "ownerId" is null and total is not null and not "isRepricingSale" and (
            ("playerId" is not null and abs(shares::bigint)=1)
            or ("fundSymbol" is not null and "fundSymbol"='TOTAL' and shares>0 and total>=shares::bigint*price)
          )
        )
      `,
        [],
        'valid_house_trade'
      );
    });
    const {
      rows: [opening]
    } = await tx.raw(`
      with balances(id,amount) as (
        select id, credits from players
        union all select "playerId",amount from bets where "isActive"
        union all select "playerId",amount from "casinoRounds" where payout is null
        union all select "placedByPlayerId",amount from bounties where not "isClaimed"
        union all select "ownerId", case when shares>0 then 1 else -1 end *
          coalesce(total, abs(shares::bigint)*price) from "shareTrades" where not "isHouse"
        union all select "ownerId",ask::bigint*quantity-coalesce(payout,0) from "optionPositions"
        union all select "playerId",case "drop" when 'original' then -10000 when 'market' then -100000 else 0 end
          from "newYearRewards" where "claimedAt" is not null
      )
      select count(distinct p.id)::int as "activePlayers",
        greatest(1000, sum(b.amount)::float8 / nullif(count(distinct p.id),0)) as "perPlayer"
      from players p join balances b on b.id=p.id where p."isActive"
    `);
    await tx('creditSupply').insert({
      ...opening,
      asOf: getMarketCutoff().toJSDate()
    });
  }
};

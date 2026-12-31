import loadOptionMarkets from '#src/functions/load-option-markets.js';

export default async tx => {
  const positions = await tx('optionPositions').where({ status: 'open' });
  const markets = await loadOptionMarkets(
    tx,
    [...new Set(positions.map(p => p.playerId))],
    { includeHouse: false }
  );
  const sales = positions.map(position => {
    const { sharePrice, model } = markets.get(position.playerId);
    const { bid } = model.quote(
      { ...position, games: position.remaining },
      false
    );
    return { id: position.id, price: sharePrice, bid };
  });
  await tx.raw(
    `
    with holdings as (
      select "ownerId", "playerId", sum(shares) as quantity
      from "shareTrades"
      group by "ownerId", "playerId" having sum(shares) > 0
    ), sold as (
      insert into "shareTrades" ("ownerId", "playerId", shares, price, "isRepricingSale")
      select h."ownerId", h."playerId",
             -least(h.quantity - n, 2147483647)::int, p."sharePrice", true
      from holdings h join players p on p.id = h."playerId"
      cross join lateral generate_series(0::bigint, h.quantity - 1, 2147483647) n
      returning "ownerId", -shares::bigint * price as payout
    ), closed as (
      update "optionPositions" o set status = 'sold', "isRepricingSale" = true,
        "closePrice" = s.price, "closedAt" = now(), payout = s.bid::bigint * o.quantity
      from jsonb_to_recordset(?::jsonb) as s(id int, price int, bid int)
      where o.id = s.id and o.status = 'open'
      returning o."ownerId", o.payout
    ), proceeds as (
      select "ownerId", sum(payout) as amount
      from (select * from sold union all select * from closed) sales
      group by "ownerId"
    )
    update players p set credits = p.credits + proceeds.amount
    from proceeds where p.id = proceeds."ownerId"
  `,
    [JSON.stringify(sales)]
  );
};

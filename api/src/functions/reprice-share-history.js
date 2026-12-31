import getPlayerGameRating from '#src/functions/get-player-game-rating.js';

export default async tx => {
  const history = await tx('sharePrices')
    .select(
      'id',
      'playerId',
      'price',
      'previousPrice',
      'margin',
      'expectedMargin'
    )
    .orderBy('id');
  const players = new Map();
  const changes = [];
  for (const row of history) {
    const id = row.playerId;
    const player = players.get(id) ?? { id, elo: 250, sharePrice: 100 };
    const { elo, snapshot } = getPlayerGameRating(
      player,
      row.margin,
      row.expectedMargin
    );
    const { price, previousPrice } = snapshot;
    players.set(id, { id, elo, sharePrice: price });
    if (row.price !== price || row.previousPrice !== previousPrice) {
      changes.push({ id: row.id, price, previousPrice });
    }
  }
  for (let i = 0; i < changes.length; i += 1000) {
    await tx.raw(
      `
      update "sharePrices" h set "priceBeforeRepricing" = h.price, price = r.price,
        "previousPrice" = r."previousPrice", "isReconstructed" = true
      from jsonb_to_recordset(?::jsonb) as r(id int, price int, "previousPrice" int)
      where h.id = r.id
    `,
      [JSON.stringify(changes.slice(i, i + 1000))]
    );
  }
  if (changes.length) {
    await tx.raw(`
      update "sharePrices" set id = default where id in (
        select max(id) from "sharePrices" group by "playerId"
        having bool_or("priceBeforeRepricing" is not null)
      )
    `);
  }
  await tx.raw(`
    update players p set "sharePrice" = coalesce((
      select price from "sharePrices" where "playerId" = p.id order by id desc limit 1
    ), 100)
  `);
};

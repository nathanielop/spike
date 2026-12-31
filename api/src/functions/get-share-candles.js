export default (tx, interval) => {
  const bucket =
    interval === 'game'
      ? tx.raw('id')
      : tx.raw(`date_trunc(?, "createdAt" at time zone 'America/Chicago')`, [
          interval
        ]);
  const prices = tx('sharePrices');
  if (interval === 'game') prices.whereNotNull('gameId');
  return prices
    .select(
      tx.raw('min("createdAt") as "startedAt"'),
      tx.raw('min(id) as "firstId"'),
      tx.raw('count("gameId")::int as games'),
      tx.raw('count("tradeId")::int as trades'),
      tx.raw(
        '(array_agg("tradeId" is not null order by id desc))[1] as "lastWasTrade"'
      ),
      tx.raw('bool_or("isReconstructed") as "isReconstructed"'),
      tx.raw('(array_agg("previousPrice" order by id))[1] as open'),
      tx.raw('max(greatest("previousPrice", price)) as high'),
      tx.raw('min(least("previousPrice", price)) as low'),
      tx.raw('(array_agg(price order by id desc))[1] as close'),
      tx.raw(
        '(array_agg(price - "previousPrice" order by id desc))[1] as change'
      ),
      tx.raw('(array_agg(margin order by id desc))[1] as margin'),
      tx.raw(
        '(array_agg("expectedMargin" order by id desc))[1] as "expectedMargin"'
      )
    )
    .groupBy(bucket)
    .orderBy('firstId', 'desc');
};

import getCreditIndex from '#src/functions/get-credit-index.js';
import getHouseOrder from '#src/functions/get-house-order.js';
import lockFunds from '#src/functions/lock-funds.js';
import nextMarketReview from '#src/functions/next-market-review.js';
import notifyMarketChange from '#src/functions/notify-market-change.js';
import playingPlayerIds from '#src/functions/playing-player-ids.js';

export default async (tx, random = Math.random) => {
  const { nextReviewAt, now } = await tx('marketTrader')
    .where({ id: 1 })
    .forUpdate()
    .first('nextReviewAt', tx.raw('statement_timestamp() as now'));
  if (nextReviewAt > now) return nextReviewAt;
  await lockFunds(tx);
  const creditIndex = await getCreditIndex(tx);
  const games = tx('sharePrices')
    .whereColumn('playerId', 'p.id')
    .whereNotNull('gameId')
    .orderBy('id', 'desc')
    .limit(10)
    .select('margin', 'expectedMargin');
  const candidates = await tx('players as p')
    .where({ isActive: true })
    .whereNotIn('p.id', playingPlayerIds(tx))
    .where(q =>
      q
        .whereNull('lastHouseTrade')
        .orWhere('lastHouseTrade', '<', new Date(now - 5 * 60000))
    )
    .orderByRaw(
      `coalesce("lastHouseTrade",'epoch'::timestamptz)+random()*interval '30 minutes'`
    )
    .limit(12)
    .forUpdate()
    .skipLocked()
    .select(
      'p.id',
      'p.elo',
      'p.sharePrice',
      'p.sharesOutstanding',
      'p.houseShares',
      'p.housePremium',
      tx.raw('(select json_agg(g) from (?) g) as games', [games])
    );
  let filled = false;
  for (const player of candidates) {
    const order = getHouseOrder(
      player,
      player.games ?? [],
      random(),
      creditIndex
    );
    if (!order) continue;
    const playerId = player.id;
    const { shares, move } = order;
    const price = player.sharePrice + move;
    const total = Math.abs(shares) * Math.max(price, player.sharePrice);
    await tx('players')
      .where({ id: playerId })
      .update({
        sharesOutstanding: Number(player.sharesOutstanding) + shares,
        houseShares: player.houseShares + shares,
        housePremium: player.housePremium + move,
        sharePrice: price,
        lastHouseTrade: now
      });
    const [trade] = await tx('shareTrades')
      .insert({ playerId, shares, price, total, isHouse: true })
      .returning('id');
    await tx('sharePrices').insert({
      playerId,
      tradeId: trade.id,
      price,
      previousPrice: player.sharePrice,
      margin: 0,
      expectedMargin: 0
    });
    await notifyMarketChange(tx, 'house');
    filled = true;
    break;
  }
  const next = nextMarketReview(now, filled, random);
  await tx('marketTrader').where({ id: 1 }).update({ nextReviewAt: next });
  return next;
};

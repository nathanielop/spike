import getFundDemand from '#src/functions/get-fund-demand.js';
import getGamePrice from '#src/functions/get-game-price.js';
import getSharePremium from '#src/functions/get-share-premium.js';
import getShareTotal from '#src/functions/get-share-total.js';

export default async (tx, orders, tradeId = null) => {
  if (!orders.length) return;
  const ordersByPlayer = new Map();
  for (const order of orders) {
    const group = ordersByPlayer.get(order.playerId) ?? [];
    group.push(order);
    ordersByPlayer.set(order.playerId, group);
  }
  const players = await tx('players')
    .whereIn('id', [...ordersByPlayer.keys()])
    .orderBy('id')
    .forUpdate()
    .select(
      'id',
      'sharesOutstanding',
      'sharePrice',
      'houseShares',
      'housePremium'
    );
  const fills = [];
  const prices = [];
  for (const player of players) {
    const playerId = player.id;
    const group = ordersByPlayer.get(playerId);
    let pooled = group[0].pooledMicros;
    let outstanding = Number(player.sharesOutstanding) - player.houseShares;
    let price = player.sharePrice;
    const gamePrice = getGamePrice(player);
    for (const { symbol, micros } of group) {
      const demand = getFundDemand(pooled, micros);
      const premium = getShareTotal(player.housePremium, outstanding, demand);
      pooled += micros;
      outstanding += demand;
      if (!Number.isSafeInteger(pooled) || pooled < 0) {
        throw new Error('Invalid pooled fund position.');
      }
      const previousPrice = price;
      price = gamePrice + player.housePremium + getSharePremium(outstanding);
      fills.push({
        symbol,
        playerId,
        tradeId,
        micros,
        demand,
        gamePrice,
        premium
      });
      prices.push({
        playerId,
        price,
        previousPrice,
        margin: 0,
        expectedMargin: 0
      });
    }
    await tx('players')
      .where({ id: playerId })
      .update({
        sharePrice: price,
        sharesOutstanding: outstanding + player.houseShares
      });
  }
  const rows = await tx('fundOrders').insert(fills).returning('id');
  await tx('sharePrices').insert(
    prices.map((row, i) => ({ ...row, fundOrderId: rows[i].id }))
  );
};

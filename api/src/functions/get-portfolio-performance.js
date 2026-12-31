import getFundTotal from '#src/functions/get-fund-total.js';
import getGamePrice from '#src/functions/get-game-price.js';
import getOpeningFunds from '#src/functions/get-opening-funds.js';
import getOptionModel from '#src/functions/get-option-model.js';
import getShareTotal from '#src/functions/get-share-total.js';

const day = 86400000;

const valuation = (asset, since, opening) => {
  let { price, shares, outstanding, housePremium } = asset;
  let purchases = 0;
  let proceeds = 0;
  for (const trade of asset.trades) {
    if (trade.createdAt < since) continue;
    if (trade.isHouse) housePremium -= trade.move;
    else outstanding -= trade.shares;
    if (!trade.owned) continue;
    shares -= trade.shares;
    if (trade.shares > 0) purchases += trade.total;
    else proceeds += trade.total;
  }
  const moves = [];
  for (const game of asset.games) {
    if (game.createdAt >= since) price -= game.move;
    else if (moves.length < 30) moves.push(game);
  }
  let value = asset.fund
    ? getFundTotal(
        { sharePrice: price, members: opening?.get(asset.id) ?? asset.members },
        -shares
      )
    : getShareTotal(price + housePremium, outstanding, -shares);
  let model;
  for (const position of asset.options) {
    if (position.closedAt && position.closedAt < since) continue;
    if (position.closedAt) proceeds += position.payout;
    if (position.createdAt >= since) {
      purchases += position.ask * position.quantity;
      continue;
    }
    const games =
      position.games -
      moves.filter(move => move.createdAt > position.createdAt).length;
    model ??= getOptionModel(
      price,
      moves.map(move => Math.abs(move.move)),
      asset.leverage
    );
    const remaining =
      since === Infinity ? position.remaining : Math.max(1, games);
    const { bid } = model.quote({ ...position, games: remaining }, false);
    value += bid * position.quantity;
  }
  return { value, purchases, proceeds };
};

const loadGames = async (tx, fund, ids, start) => {
  if (!ids.length) return [];
  const key = fund ? 'symbol' : 'playerId';
  const prices = tx(fund ? 'fundPrices' : 'sharePrices')
    .whereIn(key, ids)
    .whereNotNull('gameId')
    .select(
      { asset: key },
      'createdAt',
      'id',
      tx.raw('price - "previousPrice" as move'),
      tx.raw(
        'row_number() over (partition by ??, ("createdAt" >= ?) order by id desc) as rank',
        [key, start]
      )
    );
  return tx
    .from(prices.as('prices'))
    .where('createdAt', '>=', start)
    .orWhere('rank', '<=', 30)
    .orderBy('id', 'desc');
};

export default async (tx, ownerId, listings, funds) => {
  const { now } = await tx.first(tx.raw('statement_timestamp() as now'));
  const start = new Date(now - 30 * day);
  const options = await tx('optionPositions')
    .where({ ownerId, isRepricingSale: false })
    .where(q => q.whereNull('closedAt').orWhere('closedAt', '>=', start));
  if (
    !options.some(row => row.status === 'open') &&
    ![...listings, ...funds].some(row => Number(row.shares) > 0)
  ) {
    return [];
  }
  const period = tx.raw(
    'case when t."createdAt" >= ? then 1 when t."createdAt" >= ? then 7 else 30 end',
    [new Date(now - day), new Date(now - 7 * day)]
  );
  const trades = await tx('shareTrades as t')
    .leftJoin('sharePrices as p', 'p.tradeId', 't.id')
    .select(
      't.playerId',
      'fundSymbol',
      tx.raw('sum(shares)::bigint as shares, sum(total)::bigint as total'),
      tx.raw('sum(p.price - p."previousPrice")::bigint as move'),
      tx.raw('max(t."createdAt") as "createdAt"'),
      'isHouse',
      tx.raw('"ownerId" = ? as owned', [ownerId])
    )
    .whereNotNull('total')
    .where('t.createdAt', '>=', start)
    .groupBy(
      't.playerId',
      'fundSymbol',
      'isHouse',
      'owned',
      tx.raw('sign(shares)'),
      period
    );
  const fills = await tx('fundOrders as t')
    .select(
      'playerId',
      'symbol',
      tx.raw(
        'sum(micros)::bigint as micros, sum(demand)::bigint as demand, max("createdAt") as "createdAt"'
      )
    )
    .where('createdAt', '>=', start)
    .groupBy('playerId', 'symbol', period);
  const ids = new Set(
    [...trades.filter(t => t.owned), ...options].map(
      row => row.fundSymbol ?? row.playerId
    )
  );
  const assets = new Map();
  for (const row of [...listings, ...funds]) {
    const id = row.symbol ?? row.id;
    const shares = Number(row.shares ?? 0);
    if (!shares && !ids.has(id)) continue;
    const houseShares = row.houseShares ?? 0;
    const outstanding = Number(row.sharesOutstanding ?? 0) - houseShares;
    assets.set(id, {
      id,
      fund: !!row.symbol,
      members: row.members,
      leverage: row.leverage,
      price: getGamePrice(row),
      shares,
      outstanding,
      housePremium: row.housePremium ?? 0,
      options: [],
      games: [],
      trades: []
    });
  }
  for (const option of options) {
    assets.get(option.fundSymbol ?? option.playerId).options.push(option);
  }
  for (const order of trades) {
    assets.get(order.fundSymbol ?? order.playerId)?.trades.push(order);
  }
  for (const { playerId, demand, createdAt } of fills) {
    assets
      .get(playerId)
      ?.trades.push({ shares: demand, createdAt, owned: false });
  }
  for (const fund of [false, true]) {
    const keys = [...assets.keys()].filter(id => assets.get(id).fund === fund);
    const games = await loadGames(tx, fund, keys, start);
    for (const game of games) assets.get(game.asset).games.push(game);
  }
  const values = [...assets.values()];
  const current = values.reduce(
    (sum, asset) => sum + valuation(asset, Infinity).value,
    0
  );
  return [1, 7, 30].map(days => {
    let invested = 0;
    let end = current;
    const since = now - days * day;
    const opening = getOpeningFunds(listings, funds, trades, fills, since);
    for (const asset of values) {
      const { value, purchases, proceeds } = valuation(asset, since, opening);
      invested += value + purchases;
      end += proceeds;
    }
    const change = end - invested;
    return { days, change, rate: invested ? change / invested : null };
  });
};

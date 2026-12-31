import funds from '#src/constants/funds.js';
import fillFundOrders from '#src/functions/fill-fund-orders.js';
import getFundAllocations from '#src/functions/get-fund-allocations.js';
import getFundBaskets from '#src/functions/get-fund-baskets.js';
import getGamePrice from '#src/functions/get-game-price.js';
import loadFundHoldings from '#src/functions/load-fund-holdings.js';
import lockFunds from '#src/functions/lock-funds.js';
import notifyMarketChange from '#src/functions/notify-market-change.js';

export default async (tx, symbols = Object.keys(funds)) => {
  if (!symbols.length) return;
  await lockFunds(tx);
  const portfolios = await tx('fundPortfolios').whereIn('symbol', symbols);
  const includeHousePremium = await tx.schema.hasColumn(
    'players',
    'housePremium'
  );
  const roster = await tx('players')
    .select(
      'id',
      'department',
      'isActive',
      'sharePrice',
      'sharesOutstanding',
      'houseShares',
      ...(includeHousePremium ? ['housePremium'] : [])
    )
    .orderBy('id');
  const prices = new Map(roster.map(p => [p.id, getGamePrice(p)]));
  const history = await tx('sharePrices')
    .whereNotNull('gameId')
    .orderBy('createdAt', 'desc')
    .orderBy('id', 'desc')
    .limit(400)
    .select('playerId', 'margin', 'expectedMargin');
  const baskets = getFundBaskets(history, roster);
  const latest = await tx('fundPrices')
    .distinctOn('symbol')
    .orderBy('symbol')
    .orderBy('id', 'desc')
    .select('symbol', 'level');
  const levels = new Map(latest.map(row => [row.symbol, Number(row.level)]));
  const allocations = getFundAllocations(baskets, levels, prices);
  const holdings = await loadFundHoldings(tx, includeHousePremium);
  const pooled = new Map(holdings.map(row => [row.playerId, row.pooledMicros]));
  const positions = [];
  const orders = [];
  for (const { symbol, supply } of portfolios) {
    const targets = allocations[symbol];
    const changes = new Map();
    for (const member of holdings) {
      if (member.symbol === symbol) {
        changes.set(member.playerId, -member.heldMicros);
      }
    }
    for (const target of targets) {
      positions.push({ symbol, ...target });
      changes.set(
        target.playerId,
        (changes.get(target.playerId) ?? 0) + target.microsPerShare * supply
      );
    }
    for (const [playerId, micros] of changes) {
      if (micros) {
        orders.push({
          symbol,
          playerId,
          micros,
          pooledMicros: pooled.get(playerId) ?? 0
        });
      }
    }
  }
  await fillFundOrders(
    tx,
    orders.sort((a, b) => a.micros - b.micros)
  );
  await tx('fundHoldings').whereIn('symbol', symbols).delete();
  if (positions.length) await tx('fundHoldings').insert(positions);
  await tx('fundPortfolios')
    .whereIn('symbol', symbols)
    .update({ rebalancedAt: tx.fn.now(), revision: tx.raw('revision + 1') });
  await notifyMarketChange(tx);
};

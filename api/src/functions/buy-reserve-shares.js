import changeFundSupply from '#src/functions/change-fund-supply.js';
import getFundTotal from '#src/functions/get-fund-total.js';
import loadFundMarkets from '#src/functions/load-fund-markets.js';

export default async (tx, entry) => {
  const budget = Math.floor(entry.reserveCents / 100);
  if (!budget) return entry;
  const symbol = 'TOTAL';
  const members = tx('fundHoldings').where({ symbol }).select('playerId');
  await tx('players')
    .whereIn('id', members)
    .orderBy('id')
    .forUpdate()
    .select('id');
  const fund = (await loadFundMarkets(tx)).get(symbol);
  if (!fund.isActive || fund.inPlay || budget < fund.sharePrice) return entry;
  let shares = 0;
  let upper = Math.min(2147483647, Math.floor(budget / fund.sharePrice));
  while (shares < upper) {
    const quantity = Math.ceil((shares + upper) / 2);
    const cost = getFundTotal(fund, quantity);
    if (Number.isSafeInteger(cost) && cost <= budget) shares = quantity;
    else upper = quantity - 1;
  }
  if (!shares) return entry;
  const total = getFundTotal(fund, shares);
  const [trade] = await tx('shareTrades')
    .insert({
      fundSymbol: symbol,
      isHouse: true,
      price: fund.sharePrice,
      shares,
      total
    })
    .returning('id');
  await changeFundSupply(tx, fund, shares, trade.id);
  return {
    ...entry,
    reserveCents: entry.reserveCents - total * 100,
    reserveShares: entry.reserveShares + shares,
    tradeId: trade.id
  };
};

import fillFundOrders from '#src/functions/fill-fund-orders.js';

export default async (tx, { symbol, members }, shares, tradeId) => {
  await fillFundOrders(
    tx,
    members.map(({ playerId, microsPerShare, pooledMicros }) => ({
      symbol,
      playerId,
      pooledMicros,
      micros: shares * microsPerShare
    })),
    tradeId
  );
  await tx('fundPortfolios').where({ symbol }).increment('supply', shares);
};

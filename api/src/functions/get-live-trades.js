export default async (tx, orders) => {
  const shares = await orders
    .where('t.isRepricingSale', false)
    .select(tx.raw('coalesce(p.ticker,t."fundSymbol") as ticker'))
    .limit(10);
  const options = tx('optionPositions as o')
    .leftJoin('players as p', 'p.id', 'o.playerId')
    .where('o.isRepricingSale', false)
    .select(
      'o.id',
      'o.kind',
      'o.strike',
      'o.shortStrike',
      'o.bodyRadius',
      'o.wingWidth',
      'o.isShort',
      'o.games',
      'o.quantity',
      tx.raw('coalesce(p.ticker,o."fundSymbol") as ticker'),
      tx.raw(`coalesce(p.name,o."fundSymbol" || ' ETF') as name`)
    );
  const opened = await options
    .clone()
    .select('o.createdAt', 'o.ask')
    .orderBy('o.createdAt', 'desc')
    .orderBy('o.id', 'desc')
    .limit(10);
  const sold = await options
    .where('o.status', 'sold')
    .select('o.closedAt as createdAt', 'o.payout')
    .orderBy('o.closedAt', 'desc')
    .orderBy('o.id', 'desc')
    .limit(10);
  const contracts = [...sold, ...opened].map(
    ({ quantity, ask, payout, isShort, ...contract }) => {
      const opening = ask != null;
      const cost = opening ? ask * quantity : payout;
      const total = isShort ? contract.wingWidth * quantity - cost : cost;
      return {
        ...contract,
        price: Math.round(total / quantity),
        shares: opening !== isShort ? quantity : -quantity,
        total,
        isHouse: false,
        isRepricingSale: false
      };
    }
  );
  return [...contracts, ...shares]
    .sort((a, b) => b.createdAt - a.createdAt || b.id - a.id)
    .slice(0, 10);
};

export default (listings, funds, trades, fills, since) => {
  const demand = new Map(
    listings.map(p => [p.id, Number(p.sharesOutstanding) - p.houseShares])
  );
  const house = new Map(listings.map(p => [p.id, p.housePremium]));
  const portfolios = new Map(
    funds.map(({ symbol, supply, members }) => [
      symbol,
      {
        supply,
        holdings: new Map(members.map(row => [row.playerId, row.heldMicros]))
      }
    ])
  );
  for (const {
    fundSymbol,
    playerId,
    shares,
    move,
    createdAt,
    isHouse
  } of trades) {
    if (createdAt < since) continue;
    if (fundSymbol) portfolios.get(fundSymbol).supply -= shares;
    else if (isHouse) house.set(playerId, house.get(playerId) - move);
    else demand.set(playerId, demand.get(playerId) - shares);
  }
  for (const fill of fills) {
    if (fill.createdAt < since) continue;
    const { playerId, symbol, micros } = fill;
    const { holdings } = portfolios.get(symbol);
    holdings.set(playerId, (holdings.get(playerId) ?? 0) - micros);
    demand.set(playerId, demand.get(playerId) - fill.demand);
  }
  const pooled = new Map();
  for (const { holdings } of portfolios.values()) {
    for (const [playerId, position] of holdings) {
      pooled.set(playerId, (pooled.get(playerId) ?? 0) + position);
    }
  }
  const result = new Map();
  for (const [symbol, { supply, holdings }] of portfolios) {
    const members = [];
    if (supply > 0) {
      for (const [playerId, position] of holdings) {
        if (position) {
          members.push({
            outstanding: demand.get(playerId),
            housePremium: house.get(playerId),
            pooledMicros: pooled.get(playerId),
            microsPerShare: position / supply
          });
        }
      }
    }
    result.set(symbol, members);
  }
  return result;
};

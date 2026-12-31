import getGamePrice from '#src/functions/get-game-price.js';

export default async (tx, includeHousePremium = true) => {
  const positions = await tx('fundHoldings as h')
    .join('fundPortfolios as f', 'f.symbol', 'h.symbol')
    .join('players as p', 'p.id', 'h.playerId')
    .select(
      'h.*',
      'f.supply',
      'p.name',
      'p.sharePrice',
      'p.sharesOutstanding',
      'p.houseShares',
      ...(includeHousePremium ? ['p.housePremium'] : [])
    )
    .orderBy('h.weight', 'desc')
    .orderBy('p.name')
    .orderBy('p.id');
  const pooled = new Map();
  for (const { playerId, supply, microsPerShare } of positions) {
    pooled.set(
      playerId,
      (pooled.get(playerId) ?? 0) + Number(supply) * microsPerShare
    );
  }
  return positions.map(
    ({ supply, sharePrice, sharesOutstanding, ...member }) => ({
      ...member,
      heldMicros: Number(supply) * member.microsPerShare,
      outstanding: Number(sharesOutstanding) - member.houseShares,
      gamePrice: getGamePrice({
        sharePrice,
        sharesOutstanding,
        houseShares: member.houseShares,
        housePremium: member.housePremium
      }),
      pooledMicros: pooled.get(member.playerId)
    })
  );
};

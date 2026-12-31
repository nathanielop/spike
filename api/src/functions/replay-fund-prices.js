import getFundAllocations from '#src/functions/get-fund-allocations.js';
import getFundBaskets from '#src/functions/get-fund-baskets.js';
import getFundPrices from '#src/functions/get-fund-prices.js';

export default async tx => {
  const rows = await tx('sharePrices')
    .whereNotNull('gameId')
    .select(
      'gameId',
      'playerId',
      'price',
      'previousPrice',
      'margin',
      'expectedMargin',
      'createdAt',
      tx.raw(
        `date_trunc('day', "createdAt" at time zone 'America/Chicago' - interval '4 hours') as session`
      )
    )
    .orderBy(['createdAt', 'id']);
  const games = new Map();
  for (const row of rows) {
    if (!games.has(row.gameId)) games.set(row.gameId, []);
    games.get(row.gameId).push(row);
  }
  const history = [];
  const levels = new Map();
  const playerPrices = new Map();
  let baskets = {};
  let lastSession;
  let prices = [];
  for (const [gameId, game] of games) {
    if (game.length !== 4) continue;
    const session = game[0].session.getTime();
    if (lastSession !== session || !baskets.FORM?.length) {
      const targets = getFundBaskets(
        history,
        Array.from(playerPrices.keys(), id => ({ id, isActive: true }))
      );
      baskets = getFundAllocations(targets, levels, playerPrices);
      lastSession = session;
    }
    const quotes = getFundPrices(baskets, levels, game);
    for (const quote of quotes) {
      prices.push({
        ...quote,
        gameId,
        createdAt: game[0].createdAt,
        isReconstructed: true
      });
    }
    for (const row of game) {
      const prior = playerPrices.get(row.playerId) ?? 100;
      playerPrices.set(
        row.playerId,
        Math.max(1, prior + row.price - row.previousPrice)
      );
    }
    history.unshift(...game);
    if (history.length > 400) history.length = 400;
    if (prices.length >= 1000) {
      await tx('fundPrices').insert(prices);
      prices = [];
    }
  }
  if (prices.length) await tx('fundPrices').insert(prices);
};

import PublicError from '#src/constants/public-error.js';
import loadFundMarkets from '#src/functions/load-fund-markets.js';
import loadOptionMarkets from '#src/functions/load-option-markets.js';

export default async (tx, ownerId, { playerId, fundSymbol }, priceId) => {
  if (ownerId === playerId) {
    throw new PublicError('You cannot trade options on yourself.');
  }
  const accounts = await tx('players')
    .whereIn('id', fundSymbol ? [ownerId] : [ownerId, playerId])
    .orderBy('id')
    .forUpdate()
    .select('id', 'credits');
  const owner = accounts.find(p => p.id === ownerId);
  const market = fundSymbol
    ? (await loadFundMarkets(tx)).get(fundSymbol)
    : (await loadOptionMarkets(tx, [playerId])).get(playerId);
  if (!owner || !market) {
    throw new PublicError('This player is unavailable for options.');
  }
  if (market.inPlay) {
    throw new PublicError('Trading is paused until this match ends.');
  }
  if (market.priceId !== priceId) {
    throw new PublicError('The share price changed. Review the new quote.');
  }
  return { owner, market };
};

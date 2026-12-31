import getSharePremium from '#src/functions/get-share-premium.js';
import getSharePrice from '#src/functions/get-share-price.js';

export default (
  { id, elo, sharePrice, sharesOutstanding = 0 },
  margin,
  expectedMargin
) => {
  const won = margin > 0;
  const eloChange = 48 * ((won ? 1 : -1) + (margin - expectedMargin) / 10);
  const premium = getSharePremium(sharesOutstanding);
  const gamePrice = getSharePrice({
    price: sharePrice - premium,
    elo,
    eloChange,
    won
  });
  return {
    elo: Math.round(Math.max(0, elo + eloChange)),
    gamePrice,
    snapshot: {
      playerId: id,
      previousPrice: sharePrice,
      price: gamePrice + premium,
      margin,
      expectedMargin
    }
  };
};

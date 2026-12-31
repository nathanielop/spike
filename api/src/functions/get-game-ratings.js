import getGameOdds from '#src/functions/get-game-odds.js';
import getSharePrice from '#src/functions/get-share-price.js';

export default ({ winners, losers, margin }) => {
  const [winChance, lossChance] = getGameOdds(winners, losers);
  const expectedMargin = (winChance - lossChance) * 11;
  const eloChange = 48 * (1 + (margin - expectedMargin) / 10);
  return [...winners, ...losers].map(player => {
    const won = winners.includes(player);
    const { id, elo, sharePrice } = player;
    return {
      elo: Math.round(Math.max(0, elo + (won ? eloChange : -eloChange))),
      snapshot: {
        playerId: id,
        previousPrice: sharePrice,
        price: getSharePrice({
          price: sharePrice,
          won,
          margin,
          expectedMargin
        }),
        margin: won ? margin : -margin,
        expectedMargin: won ? expectedMargin : -expectedMargin
      }
    };
  });
};

import getGameOdds from '#src/functions/get-game-odds.js';
import getPlayerGameRating from '#src/functions/get-player-game-rating.js';

export default ({ winners, losers, margin, creditIndex }) => {
  const [winChance, lossChance] = getGameOdds(winners, losers);
  const expectedMargin = (winChance - lossChance) * 11;
  return [
    ...winners.map(p =>
      getPlayerGameRating(p, margin, expectedMargin, creditIndex)
    ),
    ...losers.map(p =>
      getPlayerGameRating(p, -margin, -expectedMargin, creditIndex)
    )
  ];
};

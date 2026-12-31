import getGameOdds from '#src/functions/get-game-odds.js';
import getPlayerGameRating from '#src/functions/get-player-game-rating.js';

export default ({ winners, losers, margin }) => {
  const [winChance, lossChance] = getGameOdds(winners, losers);
  const expectedMargin = (winChance - lossChance) * 11;
  return [
    ...winners.map(p => getPlayerGameRating(p, margin, expectedMargin)),
    ...losers.map(p => getPlayerGameRating(p, -margin, -expectedMargin))
  ];
};

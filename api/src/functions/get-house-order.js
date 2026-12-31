import getGamePrice from '#src/functions/get-game-price.js';

export default (player, games, outlook) => {
  const { elo, sharePrice, houseShares } = player;
  const gamePrice = getGamePrice(player);
  const rating = 100 + (elo - 250) / 6;
  const form =
    games.reduce((sum, game) => sum + game.margin - game.expectedMargin, 0) /
    Math.max(4, games.length);
  const demand = sharePrice - gamePrice - houseShares;
  const limit = Math.min(10, Math.ceil(gamePrice / 10));
  const signal = (rating - gamePrice) / 20 + form / 5 - demand / 8;
  const estimate =
    sharePrice -
    houseShares +
    limit * (0.5 + 0.33 * Math.tanh(signal) + 0.4 * (outlook - 0.5));
  const spread = estimate - sharePrice;
  if (houseShares > limit || (houseShares > 0 && spread < -0.35)) return -1;
  if (houseShares < limit && spread > 0.35) return 1;
  return 0;
};

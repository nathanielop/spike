import getGamePrice from '#src/functions/get-game-price.js';
import getRatingTarget from '#src/functions/get-rating-target.js';

export default (player, games, outlook, creditIndex) => {
  const {
    elo,
    sharePrice,
    houseShares = 0,
    housePremium = houseShares
  } = player;
  const maxShares = 100;
  const sharesPerCredit = 10;
  const maxPremium = maxShares / sharesPerCredit;
  const gamePrice = getGamePrice(player);
  const rating = getRatingTarget(elo, creditIndex);
  const form =
    games.reduce((sum, game) => sum + game.margin - game.expectedMargin, 0) /
    Math.max(4, games.length);
  const demand = sharePrice - gamePrice - housePremium;
  const limit = Math.min(maxPremium, Math.ceil(gamePrice / 10));
  const signal = (rating - gamePrice) / 20 + form / 5 - demand / 8;
  const target =
    limit * (0.5 + 0.33 * Math.tanh(signal) + 0.4 * (outlook - 0.5));
  const spread = target - housePremium;
  const confidence = Math.min(1, Math.abs(spread) / maxPremium);
  const size = Math.round(5 + 30 * confidence + 65 * confidence ** 3);
  if (housePremium > limit || (housePremium > 0 && spread < -0.35)) {
    const steps = Math.min(
      housePremium,
      Math.max(1, housePremium - limit, Math.round(size / sharesPerCredit))
    );
    return {
      shares: -Math.round((houseShares * steps) / housePremium),
      move: -steps
    };
  }
  if (housePremium >= limit || houseShares >= maxShares || spread <= 0.35) {
    return null;
  }
  const shares = Math.min(maxShares - houseShares, size);
  const move = Math.min(
    limit - housePremium,
    Math.max(1, Math.round(shares / sharesPerCredit))
  );
  return { shares, move };
};

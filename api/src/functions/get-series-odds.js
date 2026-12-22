import getGameOdds from '#src/functions/get-game-odds.js';

export default (bestOf, teamA, teamB) =>
  getGameOdds(teamA, teamB).map(p => {
    if (bestOf === 3) return p ** 2 * (3 - 2 * p);
    if (bestOf === 5) return p ** 3 * (10 - 15 * p + 6 * p ** 2);
    return p;
  });

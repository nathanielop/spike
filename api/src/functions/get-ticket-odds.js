import PublicError from '#src/constants/public-error.js';
import getPointMarket from '#src/functions/get-point-market.js';

export default async ({ tx, series, team, picksWinner, pointProps }) => {
  let odds = picksWinner ? team.odds : 1;
  if (!pointProps.length) {
    if (!picksWinner) throw new PublicError('Make at least one pick.');
    return odds;
  }
  const games = new Set();
  const market = await getPointMarket(tx, series.id);
  for (const { game, side, line } of pointProps) {
    if (game < 1 || game > Math.ceil(series.bestOf / 2) || games.has(game)) {
      throw new PublicError('Pick one total per guaranteed game.');
    }
    if (market.line !== line) {
      throw new PublicError('The points line changed. Review your picks.');
    }
    games.add(game);
    odds *= side === 'over' ? market.overOdds : 1 - market.overOdds;
  }
  return odds;
};

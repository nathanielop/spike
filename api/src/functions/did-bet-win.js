export default (bet, winnerId, games) => {
  if (bet.picksWinner && bet.seriesTeamId !== winnerId) return false;
  return bet.pointProps.every(({ game, side, line }) => {
    const result = games[game - 1];
    if (!result?.completedAt) return false;
    const total = result.winningTeamScore + result.losingTeamScore;
    return side === 'over' ? total > line : total < line;
  });
};

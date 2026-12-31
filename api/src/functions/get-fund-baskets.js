import funds from '#src/constants/funds.js';

export default (history, roster) => {
  const records = new Map();
  for (const { playerId, margin, expectedMargin } of history) {
    const stats = records.get(playerId) ?? {
      playerId,
      games: 0,
      wins: 0,
      edge: 0,
      closeWins: 0
    };
    if (stats.games === 10) continue;
    stats.games++;
    if (margin > 0) stats.wins++;
    if (margin > 0 && margin <= 3) stats.closeWins++;
    stats.edge += margin - expectedMargin;
    records.set(playerId, stats);
  }
  const baskets = {};
  for (const [symbol, { department, metric, benchmark }] of Object.entries(
    funds
  )) {
    if (benchmark) continue;
    if (department || symbol === 'TOTAL') {
      const members = roster.filter(p =>
        department ? p.department === department : p.isActive
      );
      baskets[symbol] = members.map(({ id }) => ({
        playerId: id,
        weight: 1 / members.length
      }));
      continue;
    }
    const ranked = Array.from(records.values(), stats => ({
      playerId: stats.playerId,
      score: metric(stats),
      games: stats.games
    }))
      .sort(
        (a, b) =>
          b.score - a.score ||
          b.games - a.games ||
          a.playerId.localeCompare(b.playerId)
      )
      .slice(0, 4);
    baskets[symbol] =
      ranked.length < 4
        ? []
        : ranked.map(({ playerId, score }) => {
            const peers = ranked.flatMap((row, i) =>
              row.score === score ? [4 - i] : []
            );
            const weight =
              peers.reduce((sum, value) => sum + value, 0) /
              (10 * peers.length);
            return { playerId, score, weight };
          });
  }
  return baskets;
};

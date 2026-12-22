import equippedCourt from '#src/functions/equipped-court.js';

export default team => {
  const courts = team.players.map(equippedCourt).filter(Boolean).sort();
  if (courts.length) return courts[team.id.charCodeAt(0) % courts.length];
};

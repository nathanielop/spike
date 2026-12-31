import policy from '#src/constants/credit-supply.js';

export default (history, { asOf, activePlayers, issued, net }) => {
  const previous = history[0];
  const opening = history.at(-1);
  const perCapita = activePlayers ? net / activePlayers : 0;
  const change = history
    .slice(0, -1)
    .reduce(
      (sum, row) => sum + (row.activePlayers ? row.net / row.activePlayers : 0),
      perCapita
    );
  const growth = change / Math.max(policy.minimumBase, opening.perPlayer);
  const monthly = Math.min(
    policy.monthlyCap,
    Math.max(0, growth * policy.passThrough)
  );
  const level = previous.level * (1 + monthly) ** (1 / policy.days);
  const reserveCents = previous.reserveCents + issued * policy.reservePercent;
  if (!Number.isSafeInteger(reserveCents)) {
    throw new Error('Invalid TOTAL reserve balance.');
  }
  return {
    asOf,
    activePlayers,
    issued,
    net,
    growth,
    level,
    perPlayer: Math.max(0, previous.perPlayer + perCapita),
    reserveCents,
    reserveShares: previous.reserveShares,
    tradeId: null
  };
};

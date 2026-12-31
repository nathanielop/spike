export default (tx, playerId, drop) =>
  tx('newYearRewards')
    .where({ playerId, drop })
    .whereNull('claimedAt')
    .where('expiresAt', '>', tx.raw('statement_timestamp()'));

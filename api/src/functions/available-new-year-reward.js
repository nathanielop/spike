export default (tx, playerId) =>
  tx('newYearRewards')
    .where({ playerId })
    .whereNull('claimedAt')
    .where('expiresAt', '>', tx.raw('statement_timestamp()'));

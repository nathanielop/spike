// Total credits bet on each team of this series. Used by the betting UI to
// show a live parimutuel payout estimate. Kept as a separate (lazily resolved)
// field so the common `teams` queries don't pay for the aggregate.
export default {
  type: { arrayOf: { object: { teamId: 'id', total: 'integer' } } },
  resolve: async ({ context: { load }, object: { id } }) => {
    const rows = await load.tx
      .select(
        'bets.seriesTeamId',
        load.tx.raw('sum(bets.amount)::bigint as total')
      )
      .from('bets')
      .join('seriesTeams', 'seriesTeams.id', 'bets.seriesTeamId')
      .where({ seriesId: id, picksWinner: true })
      .groupBy('bets.seriesTeamId');

    return rows.map(({ seriesTeamId, total }) => ({
      teamId: seriesTeamId,
      total
    }));
  }
};

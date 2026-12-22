import PublicError from '#src/constants/public-error.js';
import notifyGameChange from '#src/functions/notify-game-change.js';

export default {
  type: 'root',
  input: { object: { id: 'id' } },
  resolve: async ({ input: { id }, context: { load, player } }) => {
    const bet = await load('bets', id);
    if (!bet || player?.id !== bet.playerId) {
      throw new PublicError('You do not have permission to delete this bet');
    }
    const team = await load('seriesTeams', bet.seriesTeamId);
    await load.tx.transaction(async tx => {
      const series = await tx('series')
        .where({ id: team.seriesId })
        .forUpdate()
        .first();
      if (
        series.completedAt ||
        series.createdAt < Date.now() - 300000 ||
        (await tx('games')
          .where({ seriesId: series.id })
          .whereNotNull('completedAt')
          .first())
      ) {
        throw new PublicError('Betting is closed for this series');
      }
      const deleted = await tx('bets')
        .where({ id, isActive: true, playerId: player.id })
        .delete();
      if (!deleted) throw new PublicError('This bet is no longer active.');
      await tx('players')
        .where({ id: player.id })
        .increment('credits', bet.amount);
      await notifyGameChange(tx, player.id);
    });
  }
};

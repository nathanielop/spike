import PublicError from '#src/constants/public-error.js';
import notifyGameChange from '#src/functions/notify-game-change.js';

export default {
  type: 'root',
  input: {
    object: {
      id: 'id'
    }
  },
  resolve: async ({ input: { id }, context: { load, player } }) => {
    const game = await load('games', id);
    if (!game || !player?.isAdmin) {
      throw new PublicError("You don't have permission to delete this game");
    }

    if (game.completedAt) {
      throw new PublicError('You cannot delete a completed game');
    }

    await load.tx.transaction(async tx => {
      const series = await tx('series')
        .where({ id: game.seriesId })
        .forUpdate()
        .first();
      if (series.completedAt) {
        throw new PublicError('This match has already ended.');
      }
      const deleted = await tx
        .delete()
        .from('games')
        .where({ id })
        .whereNull('completedAt');
      if (!deleted) throw new PublicError('This game has already ended.');

      await tx
        .table('series')
        .update({ completedAt: new Date() })
        .where({ id: game.seriesId });

      const bets = await tx('bets')
        .select('bets.*')
        .join('seriesTeams', 'seriesTeams.id', 'bets.seriesTeamId')
        .where({ seriesId: game.seriesId, isActive: true })
        .orderBy('bets.playerId');
      for (const bet of bets) {
        await tx('players')
          .where({ id: bet.playerId })
          .increment('credits', bet.amount);
      }
      if (bets.length) {
        await tx('bets')
          .whereIn(
            'id',
            bets.map(bet => bet.id)
          )
          .delete();
      }
      await notifyGameChange(tx);
    });
  }
};

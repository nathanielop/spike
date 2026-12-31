import PublicError from '#src/constants/public-error.js';
import createId from '#src/functions/create-id.js';
import notifyGameChange from '#src/functions/notify-game-change.js';

export default {
  type: 'root',
  input: {
    object: {
      seriesId: 'id'
    }
  },
  resolve: async ({ context: { load, player }, input: { seriesId } }) => {
    const id = createId();
    await load.tx.transaction(async tx => {
      const series = await tx('series')
        .where({ id: seriesId })
        .forUpdate()
        .first();
      if (!series || !player?.isAdmin) {
        throw new PublicError(
          'You do not have permission to create a new game for this series'
        );
      }
      const games = await tx('games').where({ seriesId }).select('completedAt');
      if (
        series.completedAt ||
        games.filter(game => game.completedAt).length >= series.bestOf
      ) {
        throw new PublicError('This series has already been completed');
      }
      if (games.some(game => !game.completedAt)) {
        throw new PublicError(
          'There is already a game in progress for this series'
        );
      }
      await tx.insert({ id, seriesId, createdAt: new Date() }).into('games');
      await notifyGameChange(tx);
    });

    return { createdGame: { id } };
  }
};

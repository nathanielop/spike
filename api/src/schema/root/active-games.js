import PublicError from '#src/constants/public-error.js';

export default {
  type: { arrayOf: 'game' },
  resolve: async ({ context: { player, load } }) => {
    if (!player) throw new PublicError('Sign in to view active games.');
    return load.tx
      .select('games.*')
      .from('games')
      .join('series', 'series.id', 'games.seriesId')
      .whereNull('series.completedAt')
      .whereNull('games.completedAt')
      .orderBy('games.createdAt', 'desc')
      .limit(8);
  }
};

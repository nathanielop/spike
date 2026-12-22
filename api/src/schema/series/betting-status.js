import getBettingStatus from '#src/functions/get-betting-status.js';

export default {
  type: 'string',
  resolve: async ({ context: { load, player }, object: { id } }) => {
    if (!player) return 'Sign in to place a bet.';
    const series = await load('series', id);
    return getBettingStatus({
      load,
      playerId: player.id,
      series,
      now: new Date()
    });
  }
};

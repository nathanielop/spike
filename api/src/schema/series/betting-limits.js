import PublicError from '#src/constants/public-error.js';
import getBettingLimits from '#src/functions/get-betting-limits.js';

export default {
  type: {
    object: {
      remainingProfit: 'integer',
      boostAvailable: 'boolean',
      maxStake: 'integer',
      maxProfit: 'integer',
      boostPercent: 'integer',
      maxBoost: 'integer'
    }
  },
  resolve: async ({ context: { load, player }, object: { id } }) => {
    if (!player) throw new PublicError('Sign in to see your betting limits.');
    const { seasonId } = await load('series', id);
    return getBettingLimits({
      tx: load.tx,
      playerId: player.id,
      seasonId,
      now: new Date()
    });
  }
};

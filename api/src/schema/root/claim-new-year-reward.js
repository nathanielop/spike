import amounts from '#src/constants/new-year-credits.js';
import newYearDrop from '#src/constants/new-year-drop.js';
import PublicError from '#src/constants/public-error.js';
import available from '#src/functions/available-new-year-reward.js';
import notifyGameChange from '#src/functions/notify-game-change.js';

export default {
  type: 'integer',
  input: newYearDrop,
  resolve: async ({ context: { player, load }, input: { drop } }) => {
    if (!player) {
      throw new PublicError('Sign in to claim your New Year reward.');
    }
    return load.tx.transaction(async tx => {
      const amount = amounts[drop];
      const claimed = await available(tx, player.id, drop).update({
        claimedAt: tx.raw('statement_timestamp()')
      });
      if (!claimed) {
        throw new PublicError(
          'This New Year reward has expired or was already claimed.'
        );
      }
      await tx('players').where({ id: player.id }).increment('credits', amount);
      await notifyGameChange(tx, player.id);
      return amount;
    });
  }
};

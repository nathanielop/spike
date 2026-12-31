import amount from '#src/constants/new-year-credits.js';
import available from '#src/functions/available-new-year-reward.js';

export default {
  type: { nullable: { object: { amount: 'integer', expiresAt: 'datetime' } } },
  resolve: async ({ context: { player, load } }) => {
    if (!player) return null;
    const reward = await available(load.tx, player.id).first('expiresAt');
    return reward ? { ...reward, amount } : null;
  }
};

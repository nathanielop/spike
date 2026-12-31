import amounts from '#src/constants/new-year-credits.js';
import newYearDrop from '#src/constants/new-year-drop.js';
import available from '#src/functions/available-new-year-reward.js';

export default {
  input: newYearDrop,
  type: {
    nullable: {
      object: { drop: 'string', amount: 'integer', expiresAt: 'datetime' }
    }
  },
  resolve: async ({ context: { player, load }, input: { drop } }) => {
    if (!player) return null;
    const reward = await available(load.tx, player.id, drop).first('expiresAt');
    return reward ? { ...reward, drop, amount: amounts[drop] } : null;
  }
};

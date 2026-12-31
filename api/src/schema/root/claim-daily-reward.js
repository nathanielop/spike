import { DateTime } from 'luxon';

import dailyRewardRanges from '#src/constants/daily-reward-ranges.js';
import PublicError from '#src/constants/public-error.js';
import recordCreditFlow from '#src/functions/record-credit-flow.js';

export default {
  type: 'integer',
  resolve: async ({ context: { load, player } }) => {
    if (!player) {
      throw new PublicError('You must be logged in to claim your daily reward');
    }

    const today = DateTime.now()
      .setZone('America/Chicago')
      .startOf('day')
      .toJSDate();
    if (player.dailyRewardLastClaimedAt >= today) {
      throw new PublicError('You have already claimed your daily reward');
    }

    const result = Math.random();
    const reward = Number(
      Object.keys(dailyRewardRanges).find(
        k =>
          result >= dailyRewardRanges[k][0] && result < dailyRewardRanges[k][1]
      )
    );

    return load.tx.transaction(async tx => {
      const updated = await tx
        .table('players')
        .update({
          credits: tx.raw('credits + ?', [reward]),
          dailyRewardLastClaimedAt: today
        })
        .where({ id: player.id })
        .where(q =>
          q
            .whereNull('dailyRewardLastClaimedAt')
            .orWhere('dailyRewardLastClaimedAt', '<', today)
        );
      if (!updated) {
        throw new PublicError('You have already claimed your daily reward');
      }

      await recordCreditFlow(tx, 'daily', reward);
      return reward;
    });
  }
};

import { DateTime } from 'luxon';

import dailyRewardRanges from '#src/constants/daily-reward-ranges.js';
import PublicError from '#src/constants/public-error.js';

export default {
  type: 'integer',
  resolve: async ({ context: { load, player } }) => {
    if (!player) {
      throw new PublicError('You must be logged in to claim your daily reward');
    }

    if (player.dailyRewardLastClaimedAt > Date.now() - 1000 * 60 * 60 * 24) {
      throw new PublicError('You have already claimed your daily reward');
    }

    const result = Math.random();
    const reward = Number(
      Object.keys(dailyRewardRanges).find(
        k =>
          result >= dailyRewardRanges[k][0] && result < dailyRewardRanges[k][1]
      )
    );

    const updated = await load.tx
      .table('players')
      .update({
        credits: load.tx.raw('credits + ?', [reward]),
        dailyRewardLastClaimedAt: DateTime.now()
          .setZone('America/Chicago')
          .startOf('day')
          .toISO()
      })
      .where({ id: player.id })
      .where(q =>
        q
          .whereNull('dailyRewardLastClaimedAt')
          .orWhere(
            'dailyRewardLastClaimedAt',
            '<=',
            new Date(Date.now() - 86400000)
          )
      );
    if (!updated) {
      throw new PublicError('You have already claimed your daily reward');
    }

    return reward;
  }
};

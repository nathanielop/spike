import { DateTime } from 'luxon';

import lockFunds from '#src/functions/lock-funds.js';
import playingPlayerIds from '#src/functions/playing-player-ids.js';
import rebalanceFunds from '#src/functions/rebalance-funds.js';

const fn = async ({ load: { tx } }) => {
  await lockFunds(tx);
  const now = DateTime.now().setZone('America/Chicago');
  const opening = now.startOf('day').set({ hour: 4 });
  const cutoff = now < opening ? opening.minus({ days: 1 }) : opening;
  const due = await tx('fundPortfolios')
    .whereNull('rebalancedAt')
    .orWhere('rebalancedAt', '<', cutoff.toJSDate())
    .pluck('symbol');
  if (due.length) {
    if (await playingPlayerIds(tx).first()) {
      return now.plus({ minutes: 5 }).toJSDate();
    }
    await rebalanceFunds(tx, due);
  }
  return cutoff.plus({ days: 1 }).toJSDate();
};

export default Object.assign(fn, { runEvery: 24 * 60 * 60 * 1000 });

import { DateTime } from 'luxon';

import getMarketCutoff from '#src/functions/get-market-cutoff.js';
import lockFunds from '#src/functions/lock-funds.js';
import playingPlayerIds from '#src/functions/playing-player-ids.js';
import rebalanceFunds from '#src/functions/rebalance-funds.js';
import settleCreditSupply from '#src/functions/settle-credit-supply.js';

const fn = async ({ load: { tx } }) => {
  await lockFunds(tx);
  const now = DateTime.now();
  const cutoff = getMarketCutoff(now);
  const due = await tx('fundPortfolios')
    .whereNull('rebalancedAt')
    .orWhere('rebalancedAt', '<', cutoff.toJSDate())
    .pluck('symbol');
  if (await playingPlayerIds(tx).first()) {
    return now.plus({ minutes: 5 }).toJSDate();
  }
  if (due.length) await rebalanceFunds(tx, due);
  await settleCreditSupply(tx, cutoff);
  return cutoff.plus({ days: 1 }).toJSDate();
};

export default Object.assign(fn, { runEvery: 24 * 60 * 60 * 1000 });

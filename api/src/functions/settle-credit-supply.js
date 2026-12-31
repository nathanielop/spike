import { DateTime } from 'luxon';

import policy from '#src/constants/credit-supply.js';
import buyReserveShares from '#src/functions/buy-reserve-shares.js';
import getNextCreditSupply from '#src/functions/get-next-credit-supply.js';
import notifyMarketChange from '#src/functions/notify-market-change.js';

export default async (tx, cutoff) => {
  const history = await tx('creditSupply')
    .orderBy('asOf', 'desc')
    .limit(policy.days);
  let next = DateTime.fromJSDate(history[0].asOf, {
    zone: 'America/Chicago'
  }).plus({ days: 1 });
  if (next > cutoff) return;
  const { count } = await tx('players')
    .where({ isActive: true })
    .count()
    .first();
  const activePlayers = Number(count);
  const records = [];
  while (next <= cutoff) {
    const asOf = next.toJSDate();
    const {
      rows: [{ issued, net }]
    } = await tx.raw(
      `
      with batch as (
        update "creditFlows" set "settledAt"=? where "settledAt" is null and "createdAt"<? returning source,amount
      )
      select coalesce(sum(amount) filter(where source in ('match','daily','season')),0)::bigint as issued,
        coalesce(sum(amount),0)::bigint as net from batch
    `,
      [asOf, asOf]
    );
    const entry = getNextCreditSupply(history, {
      asOf,
      activePlayers,
      issued,
      net
    });
    history.unshift(entry);
    if (history.length > policy.days) history.pop();
    records.push(entry);
    next = next.plus({ days: 1 });
  }
  records[records.length - 1] = await buyReserveShares(tx, records.at(-1));
  await tx('creditSupply').insert(records);
  await notifyMarketChange(tx, 'reserve');
};

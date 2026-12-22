import { randomInt } from 'node:crypto';

import { DateTime } from 'luxon';

import availableStarterGear from '#src/functions/available-starter-gear.js';
import createId from '#src/functions/create-id.js';
import rankStoreRelease from '#src/functions/rank-store-release.js';

const fn = async ({ load }) => {
  const tx = load.tx;
  const week = DateTime.utc().toFormat("kkkk-'W'WW");
  const name = `Prism ${week}`;
  await tx.raw('select pg_advisory_xact_lock(hashtext(?))', [
    'createStoreItems'
  ]);
  if (await tx('items').where({ name }).first()) return;
  const pool = await availableStarterGear(tx);
  const hue = randomInt(360);
  const color = `hsl(${hue} 96% 64%)`;
  const accent = `hsl(${hue + randomInt(40, 200)} 92% 70%)`;
  const items = [
    {
      id: createId(),
      name,
      price: randomInt(45, 121) * 50,
      type: 'avatarEffect',
      attributes: {
        border: `4px solid ${color}`,
        borderTopColor: accent,
        borderBottomColor: accent,
        boxShadow: `0 0 13px ${color}, inset 0 0 0 2px ${accent}`
      },
      isForSale: true,
      createdAt: new Date()
    }
  ];
  if (pool.length) items.push(pool[randomInt(pool.length)]);
  await tx('items').insert(rankStoreRelease(items));
};

export default Object.assign(fn, { runEvery: 7 * 24 * 60 * 60 * 1000 });

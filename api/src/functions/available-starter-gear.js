import { randomInt } from 'node:crypto';

import starterGear from '#src/constants/starter-gear.js';
import createId from '#src/functions/create-id.js';

export default async tx => {
  const names = await tx('items')
    .whereIn(
      'name',
      starterGear.map(item => item.name)
    )
    .pluck('name');
  const existing = new Set(names.map(name => name.toLowerCase()));
  return starterGear
    .filter(item => !existing.has(item.name.toLowerCase()))
    .map(item => ({
      ...item,
      id: createId(),
      price:
        item.type === 'badge'
          ? randomInt(60, 161) * 50
          : randomInt(160, 301) * 50,
      isForSale: true,
      createdAt: new Date()
    }));
};

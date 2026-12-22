import { randomInt } from 'node:crypto';

import assignItemRarity from '#src/functions/assign-item-rarity.js';

export default (items, draw = randomInt) =>
  assignItemRarity(items, { legendaryCount: draw(3) === 0 ? 1 : 0, draw });

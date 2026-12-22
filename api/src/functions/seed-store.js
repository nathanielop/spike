import assignItemRarity from '#src/functions/assign-item-rarity.js';
import availableStarterGear from '#src/functions/available-starter-gear.js';

export default async load => {
  const items = await availableStarterGear(load.tx);
  if (items.length) await load.tx('items').insert(assignItemRarity(items));
  return items.length;
};

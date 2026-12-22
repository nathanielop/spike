import itemRarities from '#src/constants/item-rarities.js';

export default {
  type: { arrayOf: { object: { name: 'string', percent: 'integer' } } },
  resolve: () =>
    Object.entries(itemRarities).map(([name, percent]) => ({ name, percent }))
};

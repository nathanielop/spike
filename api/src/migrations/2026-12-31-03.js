import effects from '#src/constants/effect-collection.js';
import createId from '#src/functions/create-id.js';

export default {
  up: async tx => {
    const existing = await tx('items')
      .where({ type: 'effect' })
      .pluck('attributes');
    const additions = effects
      .filter(
        item =>
          !existing.some(
            attributes => attributes.effect === item.attributes.effect
          )
      )
      .map(item => ({
        ...item,
        id: createId(),
        createdAt: new Date(),
        isForSale: true
      }));
    if (additions.length) await tx('items').insert(additions);
  }
};

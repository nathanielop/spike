import effects from '#src/constants/effect-expansion.js';
import createId from '#src/functions/create-id.js';

export default {
  up: async tx => {
    const existing = await tx('items').select('name', 'type', 'attributes');
    const names = new Set(existing.map(item => item.name.toLowerCase()));
    const styles = new Set(
      existing
        .filter(item => item.type === 'effect')
        .map(item => item.attributes.effect)
    );
    const createdAt = new Date();
    const additions = effects
      .filter(
        item =>
          !names.has(item.name.toLowerCase()) &&
          !styles.has(item.attributes.effect)
      )
      .map(item => ({ ...item, id: createId(), createdAt, isForSale: true }));
    if (additions.length) await tx('items').insert(additions);
  }
};

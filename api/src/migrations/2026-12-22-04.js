import courts from '#src/constants/court-collection.js';
import frames from '#src/constants/frame-collection.js';
import gear from '#src/constants/gear-collection.js';
import createId from '#src/functions/create-id.js';

export default {
  up: async tx => {
    const collection = [...frames, ...gear, ...courts];
    const existing = await tx('items').whereIn('name', collection.map(item => item.name)).pluck('name');
    const names = new Set(existing.map(name => name.toLowerCase()));
    const createdAt = new Date();
    const additions = collection.filter(item => !names.has(item.name.toLowerCase()))
      .map(item => ({ ...item, id: createId(), isForSale: true, createdAt }));
    if (additions.length) await tx('items').insert(additions);
  }
};

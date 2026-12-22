import createLoad from '#src/functions/create-load.js';
import createWork from '#src/functions/create-work.js';

export default {
  up: async tx => {
    await createWork({ type: 'createStoreItems', load: createLoad({ tx }) });
  },

  down: async tx => {
    await tx.delete().from('work').where({ type: 'createStoreItems' });
  }
};

import purchaseItems from '#src/functions/purchase-items.js';

export default {
  type: 'root',
  input: {
    object: {
      itemIds: { arrayOf: 'id', minLength: 1, maxLength: 100 },
      expectedTotal: 'integer'
    }
  },
  resolve: ({ context, input: { itemIds, expectedTotal } }) =>
    purchaseItems(context, itemIds, expectedTotal)
};

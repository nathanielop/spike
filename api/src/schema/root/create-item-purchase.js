import purchaseItems from '#src/functions/purchase-items.js';

export default {
  type: 'root',
  input: { object: { itemId: 'id' } },
  resolve: ({ context, input: { itemId } }) => purchaseItems(context, [itemId])
};

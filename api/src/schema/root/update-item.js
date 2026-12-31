import PublicError from '#src/constants/public-error.js';
import maybeUpdate from '#src/functions/maybe-update.js';
import validateEffect from '#src/functions/validate-effect.js';
import validateItemSupply from '#src/functions/validate-item-supply.js';

export default {
  type: 'root',
  input: {
    object: {
      attributes: { optional: {} },
      description: { optional: { nullable: 'string' } },
      discountedPrice: {
        optional: { nullable: { type: 'integer', typeInput: { min: 0 } } }
      },
      isForSale: { optional: 'boolean' },
      id: 'id',
      limitedTo: {
        optional: { nullable: { type: 'integer', typeInput: { min: 0 } } }
      },
      name: { optional: 'string' },
      price: { optional: { type: 'integer', typeInput: { min: 0 } } },
      rarity: { optional: 'itemRarity' },
      type: { optional: 'itemType' }
    }
  },
  resolve: async ({ input: { id, ...changes }, context: { load, player } }) => {
    if (!player?.isSuperAdmin) {
      throw new PublicError('You do not have permission to edit store items.');
    }
    await load.tx.transaction(async tx => {
      const item = await tx('items').where({ id }).forUpdate().first();
      if (!item) throw new PublicError('Item not found');
      const update = {};
      maybeUpdate(update, item, changes);
      if (!Object.keys(update).length) return;
      const next = { ...item, ...update };
      validateEffect(next);
      validateItemSupply(next);
      if (next.limitedTo != null) {
        const { count } = await tx('itemPurchases')
          .where({ itemId: id })
          .count()
          .first();
        if (Number(count) > next.limitedTo) {
          throw new PublicError(
            'The quantity limit cannot be lower than the number already owned.'
          );
        }
        if (Number(count) === next.limitedTo) update.isForSale = false;
      }
      await tx('items').where({ id }).update(update);
    });
  }
};

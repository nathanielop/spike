import PublicError from '#src/constants/public-error.js';
import createId from '#src/functions/create-id.js';
import validateEffect from '#src/functions/validate-effect.js';
import validateItemSupply from '#src/functions/validate-item-supply.js';

export default {
  type: 'root',
  input: {
    object: {
      attributes: {},
      description: { nullable: 'string' },
      discountedPrice: { nullable: { type: 'integer', typeInput: { min: 0 } } },
      isForSale: { type: 'boolean', defaultValue: true },
      limitedTo: { nullable: { type: 'integer', typeInput: { min: 0 } } },
      name: 'string',
      price: { type: 'integer', typeInput: { min: 0 } },
      rarity: { type: 'itemRarity', defaultValue: 'common' },
      type: 'itemType'
    }
  },
  resolve: async ({
    context: { load, player },
    input: {
      attributes,
      description,
      discountedPrice,
      isForSale,
      limitedTo,
      name,
      price,
      rarity,
      type
    }
  }) => {
    if (!player?.isSuperAdmin) {
      throw new PublicError(
        'You do not have permission to create a new store item'
      );
    }

    validateEffect({ type, attributes });
    validateItemSupply({ rarity, limitedTo });
    const id = createId();
    await load.tx
      .insert({
        id,
        attributes,
        description,
        discountedPrice,
        isForSale,
        limitedTo,
        name,
        price,
        rarity,
        type,
        createdAt: new Date()
      })
      .into('items');

    return { createdItem: { id } };
  }
};

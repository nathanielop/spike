import createDbType from '#src/functions/create-db-type.js';
import itemPrice from '#src/functions/item-price.js';

const priceField = (field, base = false) => ({
  type: field === 'price' ? 'integer' : { nullable: 'integer' },
  resolve: async ({ context: { load }, object }) => {
    const item = field in object ? object : await load('items', object.id);
    return base ? item[field] : itemPrice(item, field);
  }
});

export default createDbType({
  table: 'items',
  local: {
    attributes: {},
    description: { nullable: 'string' },
    isForSale: 'boolean',
    limitedTo: { nullable: 'integer' },
    name: 'string',
    rarity: 'itemRarity',
    type: 'itemType'
  },
  fields: {
    price: priceField('price'),
    discountedPrice: priceField('discountedPrice'),
    basePrice: priceField('price', true),
    baseDiscountedPrice: priceField('discountedPrice', true)
  }
});

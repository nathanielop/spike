import itemRarities from '#src/constants/item-rarities.js';
import assignItemRarity from '#src/functions/assign-item-rarity.js';

export default {
  up: async tx => {
    await tx.schema.alterTable('items', t => {
      t.enum('rarity', Object.keys(itemRarities))
        .notNullable()
        .defaultTo('common');
      t.check(
        `"rarity" <> 'legendary' OR ("limitedTo" IS NOT NULL AND "limitedTo" BETWEEN 1 AND 3)`,
        [],
        'legendarySupply'
      );
    });
    const sales = await tx('itemPurchases')
      .select('itemId')
      .count('* as sold')
      .groupBy('itemId');
    const soldById = new Map(sales.map(row => [row.itemId, Number(row.sold)]));
    const items = await tx('items').select(
      'id',
      'price',
      'limitedTo',
      'isForSale'
    );
    const ranked = assignItemRarity(
      items.map(item => ({ ...item, sold: soldById.get(item.id) ?? 0 })),
      {
        legendaryCount: Math.ceil(
          items.filter(item => item.isForSale && item.price > 0).length / 50
        )
      }
    );
    for (const { id, rarity, limitedTo } of ranked) {
      if (rarity !== 'common') {
        await tx('items').where({ id }).update({ rarity, limitedTo });
      }
    }
  }
};

import PublicError from '#src/constants/public-error.js';
import createId from '#src/functions/create-id.js';
import itemPrice from '#src/functions/item-price.js';
import recordCreditFlow from '#src/functions/record-credit-flow.js';

export default async ({ load, player }, itemIds, expectedTotal) => {
  if (!player) throw new PublicError('Sign in to buy items.');
  await load.tx.transaction(async tx => {
    const playerId = player.id;
    const buyer = await tx('players')
      .where({ id: playerId })
      .forUpdate()
      .first();
    const items = await tx('items')
      .whereIn('id', itemIds)
      .orderBy('id')
      .forUpdate();
    if (!items.length || items.length !== itemIds.length) {
      throw new PublicError('Select each available item only once.');
    }
    const total = items.reduce(
      (sum, item) =>
        sum + (itemPrice(item, 'discountedPrice') ?? itemPrice(item, 'price')),
      0
    );
    if (expectedTotal != null && total !== expectedTotal) {
      throw new PublicError(
        'A price changed. Reopen the shop to review your cart.'
      );
    }
    if (total > buyer.credits) {
      throw new PublicError('You do not have enough credits.');
    }
    if (
      await tx('itemPurchases')
        .where({ playerId })
        .whereIn('itemId', itemIds)
        .first()
    ) {
      throw new PublicError('You already own an item in this cart.');
    }
    for (const item of items) {
      if (!item.isForSale) {
        throw new PublicError(`${item.name} is no longer for sale.`);
      }
      if (item.limitedTo != null) {
        const { count } = await tx('itemPurchases')
          .where({ itemId: item.id })
          .count()
          .first();
        if (Number(count) >= item.limitedTo) {
          throw new PublicError(`${item.name} is sold out.`);
        }
        if (Number(count) + 1 === item.limitedTo) {
          await tx('items').where({ id: item.id }).update({ isForSale: false });
        }
      }
    }
    await tx('itemPurchases').insert(
      itemIds.map(itemId => ({
        id: createId(),
        itemId,
        playerId,
        isEquipped: false,
        createdAt: new Date()
      }))
    );
    await tx('players').where({ id: playerId }).decrement('credits', total);
    await recordCreditFlow(tx, 'store', -total);
  });
};

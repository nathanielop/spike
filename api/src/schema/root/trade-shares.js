import PublicError from '#src/constants/public-error.js';
import createEnumType from '#src/functions/create-enum-type.js';
import getSharePremium from '#src/functions/get-share-premium.js';
import getShareTotal from '#src/functions/get-share-total.js';
import playingPlayerIds from '#src/functions/playing-player-ids.js';

export default {
  type: 'integer',
  input: {
    object: {
      playerId: 'id',
      action: createEnumType(['buy', 'sell']),
      quantity: { type: 'integer', typeInput: { min: 1, max: 2147483647 } },
      expectedPrice: 'integer',
      expectedTotal: 'integer',
      lastTradeId: { nullable: 'integer' }
    }
  },
  resolve: async ({
    context: { load, player },
    input: {
      playerId,
      action,
      quantity,
      expectedPrice,
      expectedTotal,
      lastTradeId
    }
  }) => {
    if (!player) throw new PublicError('Sign in to trade shares.');
    const ownerId = player.id;
    if (playerId === ownerId) {
      throw new PublicError('You cannot trade your own shares.');
    }
    return load.tx.transaction(async tx => {
      const accounts = await tx('players')
        .whereIn('id', [ownerId, playerId])
        .orderBy('id')
        .forUpdate()
        .select('id', 'credits', 'sharePrice', 'sharesOutstanding', 'isActive');
      const listing = accounts.find(p => p.id === playerId);
      const owner = accounts.find(p => p.id === ownerId);
      if (!owner || !listing || (!listing.isActive && action === 'buy')) {
        throw new PublicError('This player is unavailable for trading.');
      }
      const price = listing.sharePrice;
      const last = await tx('shareTrades')
        .where({ ownerId })
        .orderBy('id', 'desc')
        .first('id');
      if ((last?.id ?? null) !== lastTradeId || price !== expectedPrice) {
        throw new PublicError(
          'Your portfolio or price changed. Review the new quote.'
        );
      }
      if (await playingPlayerIds(tx).where('m.playerId', playerId).first()) {
        throw new PublicError('Trading is paused until this match ends.');
      }
      const shares = action === 'buy' ? quantity : -quantity;
      const outstanding = Number(listing.sharesOutstanding);
      const gamePrice = price - getSharePremium(outstanding);
      const total = getShareTotal(gamePrice, outstanding, shares);
      const balance = owner.credits - Math.sign(shares) * total;
      if (
        !Number.isSafeInteger(total) ||
        !Number.isSafeInteger(balance) ||
        balance < 0
      ) {
        throw new PublicError('Not enough credits for this order.');
      }
      if (shares < 0) {
        const { held } = await tx('shareTrades')
          .where({ ownerId, playerId })
          .sum('shares as held')
          .first();
        if (quantity > Number(held)) {
          throw new PublicError('Not enough shares to sell.');
        }
      }
      if (expectedTotal !== total) {
        throw new PublicError('Demand changed. Review the new order total.');
      }
      const sharesOutstanding = outstanding + shares;
      const sharePrice = gamePrice + getSharePremium(sharesOutstanding);
      await tx('players').where({ id: ownerId }).update({ credits: balance });
      await tx('players')
        .where({ id: playerId })
        .update({ sharesOutstanding, sharePrice });
      const [trade] = await tx('shareTrades')
        .insert({ ownerId, playerId, shares, price: sharePrice, total })
        .returning('id');
      await tx('sharePrices').insert({
        playerId,
        tradeId: trade.id,
        previousPrice: price,
        price: sharePrice,
        margin: 0,
        expectedMargin: 0
      });
      await tx.raw("select pg_notify('jtspike_market', ?)", [ownerId]);
      return balance;
    });
  }
};

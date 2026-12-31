import PublicError from '#src/constants/public-error.js';
import createEnumType from '#src/functions/create-enum-type.js';
import notifyGameChange from '#src/functions/notify-game-change.js';
import playingPlayerIds from '#src/functions/playing-player-ids.js';

export default {
  type: 'integer',
  input: {
    object: {
      playerId: 'id',
      action: createEnumType(['buy', 'sell']),
      quantity: { type: 'integer', typeInput: { min: 1, max: 2147483647 } },
      expectedPrice: 'integer',
      lastTradeId: { nullable: 'integer' }
    }
  },
  resolve: async ({
    context: { load, player },
    input: { playerId, action, quantity, expectedPrice, lastTradeId }
  }) => {
    if (!player) throw new PublicError('Sign in to trade shares.');
    const ownerId = player.id;
    return load.tx.transaction(async tx => {
      const accounts = await tx('players')
        .whereIn('id', [ownerId, playerId])
        .orderBy('id')
        .forUpdate()
        .select('id', 'credits', 'sharePrice', 'isActive');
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
      const cost = shares * price;
      const balance = owner.credits - cost;
      if (
        !Number.isSafeInteger(cost) ||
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
      await tx('players').where({ id: ownerId }).update({ credits: balance });
      await tx('shareTrades').insert({ ownerId, playerId, shares, price });
      await notifyGameChange(tx, ownerId);
      return balance;
    });
  }
};

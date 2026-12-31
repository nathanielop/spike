import PublicError from '#src/constants/public-error.js';
import lockFunds from '#src/functions/lock-funds.js';
import lockOptionTrade from '#src/functions/lock-option-trade.js';
import notifyMarketChange from '#src/functions/notify-market-change.js';

export default {
  type: 'integer',
  input: {
    object: {
      id: { type: 'integer', typeInput: { min: 1, max: 2147483647 } },
      expectedBid: 'integer',
      priceId: 'integer'
    }
  },
  resolve: async ({
    context: { load, player },
    input: { id, expectedBid, priceId }
  }) => {
    if (!player) throw new PublicError('Sign in to close options.');
    const ownerId = player.id;
    return load.tx.transaction(async tx => {
      await lockFunds(tx);
      const position = await tx('optionPositions')
        .where({ id, ownerId, status: 'open' })
        .forUpdate()
        .first();
      if (!position) throw new PublicError('This position is unavailable.');
      const { owner, market } = await lockOptionTrade(
        tx,
        ownerId,
        position,
        priceId
      );
      const { bid } = market.model.quote(
        { ...position, games: position.remaining },
        false
      );
      if ((!bid && !position.isShort) || bid !== expectedBid) {
        throw new PublicError('The bid changed. Review the new quote.');
      }
      const payout = bid * position.quantity;
      const balance = owner.credits + payout;
      if (!Number.isSafeInteger(balance)) {
        throw new PublicError('The payout exceeds the balance limit.');
      }
      await tx('optionPositions').where({ id }).update({
        status: 'sold',
        payout,
        closePrice: market.sharePrice,
        closedAt: new Date()
      });
      await tx('players').where({ id: ownerId }).update({ credits: balance });
      await notifyMarketChange(tx, ownerId);
      return balance;
    });
  }
};

import fundSymbol from '#src/constants/fund-symbol.js';
import PublicError from '#src/constants/public-error.js';
import changeFundSupply from '#src/functions/change-fund-supply.js';
import createEnumType from '#src/functions/create-enum-type.js';
import getFundTotal from '#src/functions/get-fund-total.js';
import getSharePremium from '#src/functions/get-share-premium.js';
import getShareTotal from '#src/functions/get-share-total.js';
import loadFundMarkets from '#src/functions/load-fund-markets.js';
import lockFunds from '#src/functions/lock-funds.js';
import notifyMarketChange from '#src/functions/notify-market-change.js';
import playingPlayerIds from '#src/functions/playing-player-ids.js';
import validateUnderlying from '#src/functions/validate-underlying.js';

export default {
  type: 'integer',
  input: {
    object: {
      playerId: { nullable: 'id' },
      fundSymbol: { nullable: fundSymbol },
      priceId: { nullable: 'integer' },
      action: createEnumType(['buy', 'sell']),
      quantity: { type: 'integer', typeInput: { min: 1, max: 2147483647 } },
      expectedPrice: 'integer',
      expectedTotal: 'integer',
      lastTradeId: { nullable: 'integer' }
    },
    validate: validateUnderlying
  },
  resolve: async ({
    context: { load, player },
    input: {
      playerId,
      fundSymbol: symbol,
      priceId,
      action,
      quantity,
      expectedPrice,
      expectedTotal,
      lastTradeId
    }
  }) => {
    if (!player) throw new PublicError('Sign in to trade shares.');
    const ownerId = player.id;
    return load.tx.transaction(async tx => {
      if (symbol) await lockFunds(tx);
      const underlyingIds = symbol
        ? await tx('fundHoldings').where({ symbol }).pluck('playerId')
        : [playerId];
      const accounts = await tx('players')
        .whereIn('id', [ownerId, ...underlyingIds])
        .orderBy('id')
        .forUpdate()
        .select(
          'id',
          'credits',
          'sharePrice',
          'sharesOutstanding',
          'houseShares',
          'isActive'
        );
      const listing = symbol
        ? (await loadFundMarkets(tx)).get(symbol)
        : accounts.find(p => p.id === playerId);
      const owner = accounts.find(p => p.id === ownerId);
      if (!owner || !listing || (!listing.isActive && action === 'buy')) {
        throw new PublicError(
          symbol
            ? 'This ETF is unavailable for new trades.'
            : 'This player is unavailable for trading.'
        );
      }
      const price = listing.sharePrice;
      const last = await tx('shareTrades')
        .where({ ownerId })
        .orderBy('id', 'desc')
        .first('id');
      if (
        (last?.id ?? null) !== lastTradeId ||
        price !== expectedPrice ||
        (symbol && priceId !== listing.priceId)
      ) {
        throw new PublicError(
          'Your portfolio or price changed. Review the new quote.'
        );
      }
      if (
        symbol
          ? listing.inPlay
          : await playingPlayerIds(tx).where('m.playerId', playerId).first()
      ) {
        throw new PublicError('Trading is paused until this match ends.');
      }
      const shares = action === 'buy' ? quantity : -quantity;
      const outstanding =
        Number(listing.sharesOutstanding ?? 0) - (listing.houseShares ?? 0);
      const base = price - getSharePremium(outstanding);
      const total = symbol
        ? getFundTotal(listing, shares)
        : getShareTotal(base, outstanding, shares);
      const underlying = symbol ? { fundSymbol: symbol } : { playerId };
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
          .where({ ownerId, ...underlying })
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
      const sharePrice = symbol
        ? price
        : base + getSharePremium(sharesOutstanding);
      await tx('players').where({ id: ownerId }).update({ credits: balance });
      const [trade] = await tx('shareTrades')
        .insert({ ownerId, ...underlying, shares, price: sharePrice, total })
        .returning('id');
      if (symbol) {
        await changeFundSupply(tx, listing, shares, trade.id);
      } else {
        await tx('players')
          .where({ id: playerId })
          .update({
            sharesOutstanding: sharesOutstanding + listing.houseShares,
            sharePrice
          });
        await tx('sharePrices').insert({
          playerId,
          tradeId: trade.id,
          previousPrice: price,
          price: sharePrice,
          margin: 0,
          expectedMargin: 0
        });
      }
      await notifyMarketChange(tx, ownerId);
      return balance;
    });
  }
};

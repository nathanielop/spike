import fundSymbol from '#src/constants/fund-symbol.js';
import optionGames from '#src/constants/option-games.js';
import PublicError from '#src/constants/public-error.js';
import createEnumType from '#src/functions/create-enum-type.js';
import getOptionAccount from '#src/functions/get-option-account.js';
import getOptionChain from '#src/functions/get-option-chain.js';
import lockFunds from '#src/functions/lock-funds.js';
import lockOptionTrade from '#src/functions/lock-option-trade.js';
import notifyMarketChange from '#src/functions/notify-market-change.js';
import validateUnderlying from '#src/functions/validate-underlying.js';

export default {
  type: 'integer',
  input: {
    object: {
      playerId: { nullable: 'id' },
      fundSymbol: { nullable: fundSymbol },
      kind: createEnumType([
        'call',
        'put',
        'callSpread',
        'putSpread',
        'ironCondor',
        'ironButterfly'
      ]),
      strike: 'integer',
      shortStrike: { nullable: 'integer' },
      bodyRadius: { nullable: 'integer' },
      wingWidth: { nullable: 'integer' },
      isShort: { type: 'boolean', defaultValue: false },
      games: optionGames,
      quantity: { type: 'integer', typeInput: { min: 1, max: 2147483647 } },
      expectedAsk: 'integer',
      priceId: 'integer',
      lastOptionId: 'integer'
    },
    validate: validateUnderlying
  },
  resolve: async ({ context: { load, player }, input }) => {
    if (!player) throw new PublicError('Sign in to trade options.');
    const ownerId = player.id;
    const {
      playerId,
      fundSymbol: symbol,
      kind,
      strike,
      shortStrike,
      bodyRadius,
      wingWidth,
      isShort,
      games,
      quantity,
      priceId
    } = input;
    return load.tx.transaction(async tx => {
      if (symbol) await lockFunds(tx);
      const { owner, market } = await lockOptionTrade(
        tx,
        ownerId,
        input,
        priceId
      );
      if (!market.isActive) {
        throw new PublicError(
          symbol
            ? 'This ETF is unavailable for new options.'
            : 'This player is unavailable for new options.'
        );
      }
      const { lastOptionId } = await getOptionAccount(tx, ownerId);
      const offer = getOptionChain(market.model, games, false).find(
        q =>
          q.kind === kind &&
          q.strike === strike &&
          q.shortStrike === shortStrike &&
          q.bodyRadius === bodyRadius &&
          q.wingWidth === wingWidth &&
          q.isShort === isShort
      );
      if (
        !offer ||
        offer.ask !== input.expectedAsk ||
        lastOptionId !== input.lastOptionId
      ) {
        throw new PublicError(
          'The option or portfolio changed. Review the new quote.'
        );
      }
      const balance = owner.credits - offer.ask * quantity;
      if (!Number.isSafeInteger(balance) || balance < 0) {
        throw new PublicError('Not enough credits to fund this position.');
      }
      await tx('players').where({ id: ownerId }).update({ credits: balance });
      await tx('optionPositions').insert({
        ownerId,
        ...(symbol ? { fundSymbol: symbol } : { playerId }),
        kind,
        strike,
        shortStrike,
        bodyRadius,
        wingWidth,
        isShort,
        games,
        quantity,
        remaining: games,
        ask: offer.ask,
        maxPayout: offer.maxPayout,
        entryPrice: market.sharePrice,
        entryIv: market.model.iv
      });
      await notifyMarketChange(tx, ownerId);
      return balance;
    });
  }
};

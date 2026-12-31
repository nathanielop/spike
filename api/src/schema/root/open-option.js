import optionGames from '#src/constants/option-games.js';
import PublicError from '#src/constants/public-error.js';
import createEnumType from '#src/functions/create-enum-type.js';
import getOptionAccount from '#src/functions/get-option-account.js';
import getOptionChain from '#src/functions/get-option-chain.js';
import lockOptionTrade from '#src/functions/lock-option-trade.js';
import notifyGameChange from '#src/functions/notify-game-change.js';

export default {
  type: 'integer',
  input: {
    object: {
      playerId: 'id',
      kind: createEnumType(['call', 'put', 'callSpread', 'putSpread']),
      strike: 'integer',
      shortStrike: { nullable: 'integer' },
      games: optionGames,
      quantity: { type: 'integer', typeInput: { min: 1, max: 2147483647 } },
      expectedAsk: 'integer',
      priceId: 'integer',
      lastOptionId: 'integer'
    }
  },
  resolve: async ({ context: { load, player }, input }) => {
    if (!player) throw new PublicError('Sign in to buy options.');
    const ownerId = player.id;
    const { playerId, kind, strike, shortStrike, games, quantity, priceId } =
      input;
    return load.tx.transaction(async tx => {
      const { owner, market } = await lockOptionTrade(
        tx,
        ownerId,
        playerId,
        priceId
      );
      if (!market.isActive) {
        throw new PublicError('This player is unavailable for new options.');
      }
      const { lastOptionId } = await getOptionAccount(tx, ownerId);
      const offer = getOptionChain(market.model, games, false).find(
        q =>
          q.kind === kind &&
          q.strike === strike &&
          q.shortStrike === shortStrike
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
        playerId,
        kind,
        strike,
        shortStrike,
        games,
        quantity,
        remaining: games,
        ask: offer.ask,
        maxPayout: offer.maxPayout,
        entryPrice: market.sharePrice,
        entryIv: market.model.iv
      });
      await notifyGameChange(tx, ownerId);
      return balance;
    });
  }
};

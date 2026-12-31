import rules from '#src/constants/casino.js';
import PublicError from '#src/constants/public-error.js';
import blackjack from '#src/functions/casino/blackjack.js';
import dice from '#src/functions/casino/dice.js';
import handTotal from '#src/functions/casino/hand-total.js';
import plinko from '#src/functions/casino/plinko.js';
import createId from '#src/functions/create-id.js';
import recordCreditFlow from '#src/functions/record-credit-flow.js';

const publicRound = ({ version, game, amount, payout, details }) => {
  const round = { version, game, amount, payout, ...details };
  if (game === 'blackjack') {
    if (payout === null) round.dealer = details.dealer.slice(0, 1);
    round.total = handTotal(round.cards);
    round.dealerTotal = handTotal(round.dealer);
  }
  return round;
};

export default {
  type: {},
  input: {
    object: {
      action: { type: 'string', defaultValue: 'status' },
      version: { nullable: 'id' },
      amount: { nullable: 'integer' },
      choice: { nullable: 'string' },
      risk: { type: 'integer', defaultValue: 0 }
    },
    defaultValue: {}
  },
  resolve: async ({ context: { load, player }, input }) => {
    if (!player) throw new PublicError('Sign in to play casino games.');
    const playerId = player.id;
    const { action, amount, choice, version } = input;
    return load.tx.transaction(async tx => {
      const account = tx('players').where({ id: playerId });
      const { credits } = await account.clone().forUpdate().first('credits');
      const rounds = await tx('casinoRounds')
        .where({ playerId })
        .orderBy('id', 'desc')
        .limit(6);
      const latest = rounds[0];
      if (action === 'status') {
        return { credits, rules, rounds: rounds.map(publicRound) };
      }
      if ((version ?? null) !== (latest?.version ?? null)) {
        throw new PublicError(
          'Your casino round changed. Refresh to continue.'
        );
      }

      const playing = latest?.payout === null;
      let result;
      if (playing) {
        if (action !== 'hit' && action !== 'stand') {
          throw new PublicError('Finish your blackjack hand first.');
        }
        result = blackjack(action, latest.amount, latest.details);
      } else {
        if (!['plinko', 'dice', 'blackjack'].includes(action)) {
          throw new PublicError('Choose a game to start a new round.');
        }
        if (
          !Number.isInteger(amount) ||
          amount < rules.min ||
          amount > rules.max ||
          amount % rules.step
        ) {
          throw new PublicError('Bet 10 to 1,000 credits in steps of 10.');
        }
        if (amount > credits) throw new PublicError('Not enough credits.');
        if (action === 'dice') result = dice(amount, choice, input.risk);
        else if (action === 'plinko') result = plinko(amount);
        else result = blackjack(action, amount);
      }

      const update = { ...result, version: createId() };
      if (playing) {
        await tx('casinoRounds').where({ id: latest.id }).update(update);
        Object.assign(latest, update);
      } else {
        const round = { playerId, game: action, amount, ...update };
        await tx('casinoRounds').insert(round);
        rounds.unshift(round);
      }
      const balance = credits - (playing ? 0 : amount) + (result.payout ?? 0);
      if (balance !== credits) await account.update({ credits: balance });
      if (result.payout != null) {
        await recordCreditFlow(tx, 'casino', result.payout - rounds[0].amount);
      }
      return {
        credits: balance,
        rules,
        rounds: rounds.slice(0, 6).map(publicRound)
      };
    });
  }
};

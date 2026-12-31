import PublicError from '#src/constants/public-error.js';
import shareCandle from '#src/constants/share-candle.js';
import shareDemandLevels from '#src/constants/share-demand-levels.js';
import getShareCandles from '#src/functions/get-share-candles.js';
import getSharePremium from '#src/functions/get-share-premium.js';
import getShareTotal from '#src/functions/get-share-total.js';
import playingPlayerIds from '#src/functions/playing-player-ids.js';

const trade = {
  object: {
    id: 'integer',
    name: 'string',
    createdAt: 'datetime',
    shares: 'integer',
    price: 'integer',
    total: 'integer',
    isRepricingSale: 'boolean'
  }
};

export default {
  type: {
    object: {
      credits: 'integer',
      demandLevels: { arrayOf: 'integer' },
      listings: {
        arrayOf: {
          object: {
            player: 'player',
            isSelf: 'boolean',
            shares: 'integer',
            outstanding: 'integer',
            gamePrice: 'integer',
            holdingValue: 'integer',
            inPlay: 'boolean',
            history: { arrayOf: shareCandle }
          }
        }
      },
      trades: { arrayOf: trade },
      activity: { arrayOf: trade }
    }
  },
  resolve: async ({ context: { load, player } }) => {
    if (!player) throw new PublicError('Sign in to see the player market.');
    const ownerId = player.id;
    return load.tx.transaction(
      async tx => {
        const positions = tx('shareTrades')
          .select('playerId')
          .sum('shares as shares')
          .where({ ownerId })
          .groupBy('playerId');
        const listings = await tx('players as p')
          .leftJoin(positions.as('positions'), 'positions.playerId', 'p.id')
          .orderBy('p.name')
          .select(
            'p.id',
            'p.name',
            'p.emailAddress',
            'p.isActive',
            'p.sharePrice',
            'p.sharesOutstanding',
            'positions.shares',
            tx.raw('p.id in (?) as "inPlay"', [playingPlayerIds(tx)]),
            tx.raw(
              '(select json_agg(h order by h."firstId") from (?) h) as history',
              [
                getShareCandles(tx, 'day')
                  .whereColumn('playerId', 'p.id')
                  .limit(12)
              ]
            )
          );
        const orders = tx('shareTrades as t')
          .join('players as p', 'p.id', 't.playerId')
          .select(
            't.id',
            't.shares',
            't.price',
            't.isRepricingSale',
            't.createdAt',
            'p.name',
            tx.raw(
              'coalesce(t.total, abs(t.shares::bigint) * t.price) as total'
            )
          )
          .orderBy('t.id', 'desc');
        const trades = await orders.clone().where({ ownerId }).limit(10);
        const activity = await orders
          .where('t.isRepricingSale', false)
          .limit(10);
        const { credits } = await tx('players')
          .where({ id: ownerId })
          .first('credits');
        return {
          credits,
          trades,
          activity,
          demandLevels: shareDemandLevels,
          listings: listings.map(
            ({ shares, sharesOutstanding, inPlay, history, ...player }) => {
              const outstanding = Number(sharesOutstanding);
              const gamePrice =
                player.sharePrice - getSharePremium(outstanding);
              const held = Number(shares ?? 0);
              return {
                player,
                isSelf: player.id === ownerId,
                shares: held,
                outstanding,
                gamePrice,
                holdingValue: getShareTotal(gamePrice, outstanding, -held),
                inPlay,
                history: history ?? []
              };
            }
          )
        };
      },
      { isolationLevel: 'repeatable read', readOnly: true }
    );
  }
};

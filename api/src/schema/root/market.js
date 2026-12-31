import PublicError from '#src/constants/public-error.js';
import shareCandle from '#src/constants/share-candle.js';
import getShareCandles from '#src/functions/get-share-candles.js';
import playingPlayerIds from '#src/functions/playing-player-ids.js';

export default {
  type: {
    object: {
      credits: 'integer',
      listings: {
        arrayOf: {
          object: {
            player: 'player',
            shares: 'integer',
            inPlay: 'boolean',
            history: { arrayOf: shareCandle }
          }
        }
      },
      trades: {
        arrayOf: {
          object: {
            id: 'integer',
            name: 'string',
            createdAt: 'datetime',
            shares: 'integer',
            price: 'integer'
          }
        }
      }
    }
  },
  resolve: async ({ context: { load, player } }) => {
    if (!player) throw new PublicError('Sign in to see the player market.');
    const { tx } = load;
    const ownerId = player.id;
    const positions = tx('shareTrades')
      .select('playerId')
      .sum('shares as shares')
      .where({ ownerId })
      .groupBy('playerId');
    const listings = await tx('players as p')
      .leftJoin(positions.as('positions'), 'positions.playerId', 'p.id')
      .where(q =>
        q
          .where('p.isActive', true)
          .orWhere('positions.shares', '>', 0)
          .orWhereExists(tx('sharePrices').whereColumn('playerId', 'p.id'))
      )
      .orderBy('p.name')
      .select(
        'p.id',
        'p.name',
        'p.emailAddress',
        'p.isActive',
        'p.sharePrice',
        'positions.shares',
        tx.raw('p.id in (?) as "inPlay"', [playingPlayerIds(tx)]),
        tx.raw(
          '(select json_agg(h order by h."firstId") from (?) h) as history',
          [getShareCandles(tx, 'day').whereColumn('playerId', 'p.id').limit(12)]
        )
      );
    const trades = await tx('shareTrades as t')
      .join('players as p', 'p.id', 't.playerId')
      .where({ ownerId })
      .select('t.id', 't.shares', 't.price', 't.createdAt', 'p.name')
      .orderBy('t.id', 'desc')
      .limit(10);
    const { credits } = await tx('players')
      .where({ id: ownerId })
      .first('credits');
    return {
      credits,
      trades,
      listings: listings.map(({ shares, inPlay, history, ...player }) => ({
        player,
        shares: Number(shares ?? 0),
        inPlay,
        history: history ?? []
      }))
    };
  }
};

import PublicError from '#src/constants/public-error.js';
import shareCandle from '#src/constants/share-candle.js';
import createEnumType from '#src/functions/create-enum-type.js';
import getShareCandles from '#src/functions/get-share-candles.js';

export default {
  type: { arrayOf: shareCandle },
  input: {
    object: {
      interval: createEnumType(['game', 'day', 'week', 'month']),
      offset: {
        type: 'integer',
        typeInput: { min: 0, max: 2147483647 },
        defaultValue: 0
      },
      size: {
        type: 'integer',
        typeInput: { min: 1, max: 100 },
        defaultValue: 24
      }
    }
  },
  resolve: async ({
    input: { interval, offset, size },
    context: { load, player },
    object: { id }
  }) => {
    if (!player) throw new PublicError('Sign in to see share history.');
    const rows = await getShareCandles(load.tx, interval)
      .where({ playerId: id })
      .offset(offset)
      .limit(size);
    return rows.reverse();
  }
};

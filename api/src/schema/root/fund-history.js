import fundSymbol from '#src/constants/fund-symbol.js';
import PublicError from '#src/constants/public-error.js';
import getShareCandles from '#src/functions/get-share-candles.js';
import shareHistory from '#src/schema/player/share-history.js';

export default {
  type: shareHistory.type,
  input: { object: { ...shareHistory.input.object, fundSymbol } },
  resolve: async ({ input, context: { player, load } }) => {
    if (!player) throw new PublicError('Sign in to see ETF history.');
    const rows = await getShareCandles(load.tx, input.interval, true)
      .where({ symbol: input.fundSymbol })
      .offset(input.offset)
      .limit(input.size);
    return rows.reverse();
  }
};

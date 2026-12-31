import getPointMarket from '#src/functions/get-point-market.js';

export default {
  type: {
    object: {
      source: 'string',
      line: 'number',
      overOdds: 'number',
      sampleSize: 'integer'
    }
  },
  resolve: ({ context: { load }, object: { id } }) =>
    getPointMarket(load.tx, id)
};

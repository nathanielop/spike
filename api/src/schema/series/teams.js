import getSeriesTeams from '#src/functions/get-series-teams.js';

export default {
  type: {
    arrayOf: {
      object: { players: { arrayOf: 'player' }, id: 'id', odds: 'number' }
    }
  },
  resolve: async ({ context: { load }, object }) =>
    getSeriesTeams(
      load,
      object.bestOf ? object : await load('series', object.id)
    )
};

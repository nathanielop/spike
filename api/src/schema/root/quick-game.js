import config from '#src/config.js';
import isEnabled from '#src/slack/is-enabled.js';

export default {
  type: { nullable: { object: { seriesId: { nullable: 'id' } } } },
  resolve: async ({ context: { load, player } }) => {
    if (!player?.isAdmin || !isEnabled()) return null;
    const lobby = await load
      .tx('quickGameLobbies')
      .join('series', 'series.id', 'quickGameLobbies.seriesId')
      .where({ status: 'started', teamId: config.slack.teamId })
      .whereNull('series.completedAt')
      .orderBy('series.createdAt', 'desc')
      .first('quickGameLobbies.seriesId');
    return { seriesId: lobby?.seriesId ?? null };
  }
};

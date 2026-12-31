import matchQuery from '#src/constants/match-query.js';
import pave from '#src/constants/pave.js';

export default async seriesId => {
  const { series: current } = await pave.execute({
    query: {
      series: {
        $: { id: seriesId },
        ...matchQuery
      }
    }
  });
  const game = current?.games.find(g => !g.completedAt);
  if (game && !current.completedAt) return { series: current, game };
};

import pave from '#src/constants/pave.js';

export default async seriesId => {
  const { series: current } = await pave.execute({
    query: {
      series: {
        $: { id: seriesId },
        id: {},
        completedAt: {},
        bestOf: {},
        games: { id: {}, completedAt: {}, winningTeamId: {} },
        teams: {
          id: {},
          players: {
            id: {},
            name: {},
            avatarUrl: { $: { size: 200 } },
            activeBounties: { id: {} },
            items: {
              item: { id: {}, type: {}, attributes: {} },
              isEquipped: {}
            }
          }
        }
      }
    }
  });
  const game = current?.games.find(g => !g.completedAt);
  if (game && !current.completedAt) return { series: current, game };
};

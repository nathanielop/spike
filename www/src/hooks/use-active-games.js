import useBettingDeadline from '#src/hooks/use-betting-deadline.js';
import useGameUpdates from '#src/hooks/use-game-updates.js';
import usePave from '#src/hooks/use-pave.js';

export default enabled => {
  const { data, error, execute } = usePave({
    skip: true,
    query: {
      activeGames: {
        id: {},
        series: {
          id: {},
          bestOf: {},
          createdAt: {},
          bettingStatus: {},
          games: { id: {}, winningTeamId: {} },
          teams: { id: {}, players: { id: {}, name: {} } }
        }
      }
    }
  });

  useGameUpdates(execute, enabled);
  const games = enabled ? data?.activeGames : undefined;
  useBettingDeadline(
    (games ?? []).map(game => game.series),
    execute
  );

  return { games, error, execute };
};

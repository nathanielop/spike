import useBettingDeadline from '#src/hooks/use-betting-deadline.js';
import useGameUpdates from '#src/hooks/use-game-updates.js';
import usePave from '#src/hooks/use-pave.js';
import useRootContext from '#src/hooks/use-root-context.js';

export default enabled => {
  const { isRoomLocked } = useRootContext();
  const { data, error, execute } = usePave({
    skip: true,
    query: {
      activeGames: {
        id: {},
        series: {
          id: {},
          bestOf: {},
          createdAt: {},
          ...(!isRoomLocked && { bettingStatus: {} }),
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

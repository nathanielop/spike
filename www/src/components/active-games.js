import { useEffect } from 'endr';

import ActiveMatch from '#src/components/active-match.js';
import usePave from '#src/hooks/use-pave.js';
import useRootContext from '#src/hooks/use-root-context.js';

const { document, setInterval, clearInterval } = globalThis;

export default ({ onResume }) => {
  const { player } = useRootContext();
  const { data, error, execute, isLoading } = usePave({
    query: {
      activeGames: {
        id: {},
        series: {
          id: {},
          bestOf: {},
          bettingStatus: {},
          games: { id: {}, winningTeamId: {} },
          teams: { id: {}, players: { id: {}, name: {} } }
        }
      }
    }
  });

  useEffect(() => {
    if (isLoading) return;
    const refresh = () => {
      if (!document.hidden) execute();
    };
    const timer = setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [execute, isLoading]);

  const games = data?.activeGames ?? [];

  return (
    <section aria-label='Active games' className='panel my-5 divide-y'>
      <div className='flex flex-wrap items-center justify-between gap-2 px-5 py-3'>
        <h2 className='font-bold'>Active games</h2>
        {error ? (
          <button className='text-sm font-semibold underline' onclick={execute}>
            Couldn’t refresh · Retry
          </button>
        ) : games.length ? (
          <span className='inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider'>
            <span className='h-2 w-2 rounded-full bg-lime-400 ring-4 ring-lime-100' />
            {games.length} live
          </span>
        ) : (
          <span className='muted'>
            {data ? 'No games in progress' : 'Checking…'}
          </span>
        )}
      </div>
      {games.map(game => (
        <ActiveMatch
          key={game.id}
          series={game.series}
          onResume={player.isAdmin ? onResume : undefined}
          refresh={execute}
        />
      ))}
    </section>
  );
};

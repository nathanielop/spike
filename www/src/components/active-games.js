import ActiveMatch from '#src/components/active-match.js';
import useActiveGames from '#src/hooks/use-active-games.js';
import useRootContext from '#src/hooks/use-root-context.js';

export default ({ feed, onResume }) => {
  const { canManageMatches, isRoomLocked } = useRootContext();
  const localFeed = useActiveGames(!feed);
  const { games, error, execute } = feed ?? localFeed;
  if (onResume && !games?.length && !error) return null;

  return (
    <section aria-label='Active games' className='panel my-5 divide-y'>
      <div className='flex flex-wrap items-center justify-between gap-2 px-5 py-3'>
        <h2 className='font-bold'>Active games</h2>
        {error ? (
          <button className='text-sm font-semibold underline' onclick={execute}>
            Couldn’t refresh · Retry
          </button>
        ) : (
          !games?.length && (
            <span className='muted'>
              {games ? 'No games in progress' : 'Checking…'}
            </span>
          )
        )}
      </div>
      {games?.map(game => (
        <ActiveMatch
          key={game.id}
          series={game.series}
          onResume={canManageMatches || isRoomLocked ? onResume : undefined}
          refresh={execute}
        />
      ))}
    </section>
  );
};

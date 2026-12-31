import loadMatch from '#src/functions/load-match.js';
import useAsync from '#src/hooks/use-async.js';
import useNotification from '#src/hooks/use-notification.js';
import useRootContext from '#src/hooks/use-root-context.js';

export default ({ series, onResume, refresh }) => {
  const { isRoomLocked } = useRootContext();
  const { execute, error, isLoading } = useAsync(async () => {
    const match = await loadMatch(series.id);
    if (!match) {
      refresh();
      throw new Error('This match has already ended.');
    }
    onResume(match);
  });
  useNotification(error);

  const { games, teams, bestOf } = series;
  const wins = teams.map(
    team => games.filter(g => g.winningTeamId === team.id).length
  );
  return (
    <div className='grid items-center gap-3 px-5 py-4 sm:flex sm:gap-5'>
      <div className='flex items-center justify-between gap-3 sm:block sm:text-sm'>
        <strong className='block'>Game {wins[0] + wins[1] + 1}</strong>
        <span className='muted'>Best of {bestOf}</span>
      </div>
      <div className='grid min-w-0 flex-1 grid-cols-[1fr_auto_1fr] items-center gap-3 text-sm font-semibold sm:gap-5'>
        <div className='text-right [overflow-wrap:anywhere]'>
          {teams[0].players.map(p => (
            <div key={p.id}>{p.name}</div>
          ))}
        </div>
        <div
          className='rounded-lg bg-[#101a30] px-3 py-1.5 text-lg font-bold tabular-nums text-white'
          aria-label={`Series score ${wins[0]} to ${wins[1]}`}
        >
          {wins[0]} <span className='text-[#c2fc43]'>–</span> {wins[1]}
        </div>
        <div className='[overflow-wrap:anywhere]'>
          {teams[1].players.map(p => (
            <div key={p.id}>{p.name}</div>
          ))}
        </div>
      </div>
      {!isRoomLocked && series.bettingStatus === 'open' && (
        <a
          className='primary text-sm'
          href={`/profile?bet=true&seriesId=${series.id}`}
        >
          View odds
        </a>
      )}
      {onResume && (
        <button
          className='secondary text-sm'
          disabled={isLoading}
          onclick={execute}
        >
          {isLoading ? 'Opening…' : 'Resume game'}
        </button>
      )}
    </div>
  );
};

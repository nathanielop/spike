import clsx from 'clsx';

import titleize from '#src/functions/titleize.js';

export default ({ series, picks, onChange }) => {
  const { line, source, sampleSize, overOdds } = series.pointMarket;
  const label = {
    headToHead: 'head-to-head games',
    teams: 'games with either pair',
    club: 'club games'
  }[source];
  return (
    <section className='space-y-2'>
      <h3 className='font-bold'>Combined points per game</h3>
      <p className='text-xs text-slate-600'>
        {sampleSize
          ? `Line based on the last ${sampleSize} ${label}.`
          : 'Opening line until five club games are recorded.'}{' '}
        Both teams’ points count, including overtime.
      </p>
      {Array.from({ length: Math.ceil(series.bestOf / 2) }, (_, i) => {
        const game = i + 1;
        return (
          <div
            key={game}
            className='flex gap-2 items-center text-sm'
            role='group'
            aria-label={`Game ${game} points`}
          >
            <b>Game {game}</b>
            {['over', 'under'].map(side => {
              const selected = picks[game] === side;
              const odds = side === 'over' ? overOdds : 1 - overOdds;
              return (
                <button
                  key={side}
                  aria-pressed={String(selected)}
                  className={clsx(
                    'flex-1 min-h-11 border-2 py-1 px-1 rounded-xl font-bold',
                    selected
                      ? 'border-[#101a30] bg-lime-50'
                      : 'border-slate-200 hover:border-slate-400'
                  )}
                  onclick={() =>
                    onChange({ ...picks, [game]: selected ? undefined : side })
                  }
                >
                  {titleize(side)} {line}
                  <span className='text-xs font-medium text-slate-600 block sm:inline sm:ml-1'>
                    {(1 / odds).toFixed(2)}×
                  </span>
                </button>
              );
            })}
          </div>
        );
      })}
    </section>
  );
};

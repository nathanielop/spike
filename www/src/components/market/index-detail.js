import { useEffect, useRef, useState } from 'endr';
import { DateTime } from 'luxon';

import IndexChart from '#src/components/market/index-chart.js';
import formatMarketChange from '#src/functions/format-market-change.js';
import formatNumber from '#src/functions/format-number.js';

export default ({ index, onClose }) => {
  const dialog = useRef();
  const [period, setPeriod] = useState(30);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  const { symbol, name, level } = index;
  const history = index.history.slice(-period);
  const open = history[0]?.open;
  const date = row =>
    DateTime.fromISO(row.startedAt, { zone: 'America/Chicago' }).toFormat(
      'MMM d, yyyy'
    );
  const group = {
    CLUB: 'all active players with market history',
    LEAD: 'the highest-priced quarter of active players',
    CHASE: 'the lowest-priced quarter of active players'
  }[symbol];
  return (
    <dialog
      ref={dialog}
      className='trade-slip index-detail panel m-auto w-[min(94vw,34rem)] max-h-[94dvh] text-[#101a30] backdrop:bg-[#101a30]/75'
      aria-labelledby='index-name'
      oncancel={onClose}
    >
      <div className='flex items-center justify-between'>
        <h2 id='index-name' className='font-extrabold text-xl'>
          {name} Index
        </h2>
        <button
          className='w-11 h-11 rounded-full bg-slate-100 text-2xl'
          aria-label='Close index'
          onclick={onClose}
        >
          ×
        </button>
      </div>
      <p className='muted mt-2 mb-4'>Average closing share price of {group}.</p>
      {history.length > 0 ? (
        <>
          <div className='flex items-baseline gap-3 mb-3'>
            <b className='text-2xl'>
              {formatNumber(level, { minimumFractionDigits: 2 })} pts
            </b>
            <b data-trend={Math.sign(level - open)}>
              {formatMarketChange((level - open) / open)}
            </b>
          </div>
          <IndexChart history={history} label={symbol} expanded />
          <div className='flex justify-between text-xs mt-2 mb-4 text-slate-600'>
            <span>
              {date(history[0])} · {formatNumber(open)}
            </span>
            <span>{date(history.at(-1))}</span>
          </div>
          <div className='segments' role='group' aria-label='Index sessions'>
            {[5, 15, 30].map(n => (
              <button
                key={n}
                aria-pressed={String(n === period)}
                onclick={() => setPeriod(n)}
              >
                {n} sessions
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className='muted'>The chart will appear once trading starts.</p>
      )}
    </dialog>
  );
};

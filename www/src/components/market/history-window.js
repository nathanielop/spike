import { useState } from 'endr';
import { DateTime } from 'luxon';

import PriceChart from '#src/components/market/price-chart.js';
import candleQuery from '#src/constants/candle-query.js';
import formatNumber from '#src/functions/format-number.js';
import usePave from '#src/hooks/use-pave.js';

export default ({ playerId, symbol, interval, offset, setOffset }) => {
  const [index, setIndex] = useState();
  const { data, error, execute } = usePave({
    query: symbol
      ? {
          fundHistory: {
            $: { fundSymbol: symbol, interval, offset, size: 25 },
            ...candleQuery
          }
        }
      : {
          player: {
            $: { id: playerId },
            id: {},
            shareHistory: { $: { interval, offset, size: 25 }, ...candleQuery }
          }
        }
  });
  if (error) {
    return (
      <button className='subtle' onclick={execute}>
        Couldn’t load prices · Retry
      </button>
    );
  }
  const history = symbol ? data?.fundHistory : data?.player?.shareHistory;
  if (!history) return <div className='muted py-8'>Loading prices…</div>;
  if (!history.length) return <p className='muted'>No games recorded.</p>;
  const candles = history.slice(-24);
  const selected = index ?? candles.length - 1;
  const current = candles[selected];
  const label = (candle, short = false) => {
    const date = DateTime.fromISO(candle.startedAt, {
      zone: 'America/Chicago'
    });
    if (interval === 'month') return date.toFormat('MMM yyyy');
    if (short) {
      if (interval === 'week') return date.startOf('week').toFormat('MMM d');
      if (interval === 'game') return date.toFormat('MMM d · h:mm a');
      return date.toFormat('MMM d');
    }
    if (interval === 'game') return date.toFormat('MMM d, yyyy · h:mm a');
    if (interval === 'week') {
      return 'Week of ' + date.startOf('week').toFormat('MMM d, yyyy');
    }
    return date.toFormat('MMM d, yyyy');
  };
  return (
    <div>
      <div className='flex justify-between gap-1 items-center'>
        <button
          className='history-page'
          aria-label='Older candles'
          disabled={history.length <= 24}
          onclick={() => setOffset(offset + 24)}
        >
          ←
        </button>
        <div className='text-center text-xs'>
          <b>{label(current)}</b>
          <div>
            {current.games > 0 &&
              `${current.games} ${current.games === 1 ? 'game' : 'games'}`}
            {current.games > 0 && current.trades > 0 && ' · '}
            {current.trades > 0 &&
              `${current.trades} ${current.trades === 1 ? 'trade' : 'trades'}`}
            {current.isReconstructed && ' · Reconstructed'}
          </div>
        </div>
        <button
          className='history-page'
          aria-label='Newer candles'
          disabled={!offset}
          onclick={() => setOffset(offset - 24)}
        >
          →
        </button>
      </div>
      <PriceChart
        candles={candles}
        selected={selected}
        onSelect={setIndex}
        label={label(current) + ', close ' + current.close + ' credits'}
      />
      {candles.length > 1 && (
        <div className='flex justify-between gap-2 text-[11px] text-slate-500 mb-2'>
          <span>{label(candles[0], true)}</span>
          <span>{label(candles.at(-1), true)}</span>
        </div>
      )}
      <div
        className='grid grid-cols-4 gap-2 text-center text-xs text-slate-600'
        aria-live='polite'
      >
        {['open', 'high', 'low', 'close'].map(metric => (
          <div key={metric} className='capitalize'>
            {metric}
            <b className='block text-sm text-slate-900 tabular-nums'>
              {formatNumber(current[metric])}
            </b>
          </div>
        ))}
      </div>
    </div>
  );
};

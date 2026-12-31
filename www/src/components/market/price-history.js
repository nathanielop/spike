import { useState } from 'endr';

import HistoryWindow from '#src/components/market/history-window.js';
import formatNumber from '#src/functions/format-number.js';

export default ({ listing }) => {
  const [interval, setInterval] = useState('day');
  const [offset, setOffset] = useState(0);
  const latest = listing.history.at(-1);
  const margin = value =>
    formatNumber(value, {
      signDisplay: 'exceptZero',
      maximumFractionDigits: 1
    });
  if (!latest) {
    return <p className='muted mb-4'>Opening price · No games recorded yet.</p>;
  }
  return (
    <section className='market-history' aria-label='Price history'>
      <div className='segments' role='group' aria-label='Candle timeframe'>
        {['game', 'day', 'week', 'month'].map(unit => (
          <button
            key={unit}
            className='capitalize'
            aria-pressed={String(interval === unit)}
            onclick={() => {
              setInterval(unit);
              setOffset(0);
            }}
          >
            {unit}
          </button>
        ))}
      </div>
      <HistoryWindow
        key={[
          interval,
          offset,
          latest.startedAt,
          latest.games,
          latest.trades
        ].join(':')}
        playerId={listing.player?.id}
        symbol={listing.symbol}
        interval={interval}
        offset={offset}
        setOffset={setOffset}
      />
      <div className='text-xs flex justify-between items-center gap-2 border-t pt-3 mt-3'>
        <span>
          {listing.symbol
            ? 'Last club game'
            : latest.lastWasTrade
              ? 'Last trade'
              : `Last game · ${margin(latest.margin)} points, ${margin(latest.expectedMargin)} expected`}
        </span>
        <b className='whitespace-nowrap' data-trend={Math.sign(latest.change)}>
          {margin(latest.change)} cr
        </b>
      </div>
      {!listing.symbol && (
        <p className='text-xs text-slate-600 mt-1'>
          Game {formatNumber(listing.gamePrice)} cr · Demand{' '}
          {margin(listing.player.sharePrice - listing.gamePrice)} cr ·{' '}
          {formatNumber(listing.outstanding + listing.houseShares)} held
        </p>
      )}
    </section>
  );
};

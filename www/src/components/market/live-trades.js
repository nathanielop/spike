import { useEffect, useRef, useState } from 'endr';
import { DateTime } from 'luxon';

import MarketGuide from '#src/components/market/market-guide.js';
import optionKinds from '#src/constants/option-kinds.js';
import formatNumber from '#src/functions/format-number.js';
import formatOptionStrikes from '#src/functions/format-option-strikes.js';

export default ({ activity, day }) => {
  const feed = useRef();
  const [faded, setFaded] = useState(false);
  useEffect(() => {
    const list = feed.current;
    if (!list) return;
    const update = () =>
      setFaded(list.scrollTop + list.clientHeight < list.scrollHeight - 1);
    const observer = new globalThis.ResizeObserver(update);
    observer.observe(list);
    list.addEventListener('scroll', update);
    update();
    return () => {
      observer.disconnect();
      list.removeEventListener('scroll', update);
    };
  }, [activity.length]);
  return (
    <section className='market-feed panel' aria-label='Live trades'>
      <div className='market-feed-head'>
        <h2>Live trades</h2>
        <MarketGuide />
      </div>
      {activity.length ? (
        <ol
          ref={feed}
          tabIndex={0}
          data-fade={String(faded)}
          aria-label='Last 10 completed trades'
          aria-live='polite'
          aria-relevant='additions'
        >
          {activity.map(trade => {
            const when = DateTime.fromISO(trade.createdAt, {
              zone: day.zoneName
            });
            const quantity = Math.abs(trade.shares);
            const legs = trade.kind && formatOptionStrikes(trade);
            const label = trade.kind
              ? (trade.ticker ?? trade.name)
              : trade.name;
            return (
              <li
                key={
                  (trade.kind
                    ? trade.shares > 0
                      ? 'open'
                      : 'close'
                    : 'shares') + trade.id
                }
              >
                <b className='market-side' data-trend={Math.sign(trade.shares)}>
                  {trade.shares > 0 ? 'Buy' : 'Sell'}
                </b>
                <span className='feed-asset' title={trade.name}>
                  <span className='block truncate'>
                    {trade.isHouse && trade.ticker === 'TOTAL' && (
                      <b className='reserve-tag'>Reserve</b>
                    )}
                    {formatNumber(quantity)} × {label}
                  </span>
                  {trade.kind && (
                    <small>
                      {optionKinds[trade.kind]} {legs} · {trade.games} games
                    </small>
                  )}
                </span>
                <b
                  title={
                    trade.kind ? 'Fill per contract' : 'Average fill per share'
                  }
                >
                  {formatNumber(trade.total / quantity, {
                    maximumFractionDigits: 2
                  })}{' '}
                  cr
                </b>
                <time
                  dateTime={trade.createdAt}
                  title={when.toFormat("MMM d, yyyy · HH:mm:ss 'CT'")}
                >
                  {when.hasSame(day, 'day')
                    ? when.toFormat('HH:mm:ss')
                    : when.toFormat('MMM d')}
                </time>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className='muted px-4 pb-3'>No completed trades yet.</p>
      )}
    </section>
  );
};

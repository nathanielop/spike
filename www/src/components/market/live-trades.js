import { useEffect, useRef, useState } from 'endr';
import { DateTime } from 'luxon';

import MarketGuide from '#src/components/market/market-guide.js';
import formatNumber from '#src/functions/format-number.js';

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
          aria-label='Last 10 completed share trades'
          aria-live='polite'
          aria-relevant='additions'
        >
          {activity.map(trade => {
            const when = DateTime.fromISO(trade.createdAt, {
              zone: day.zoneName
            });
            const quantity = Math.abs(trade.shares);
            return (
              <li key={trade.id}>
                <b className='market-side' data-trend={Math.sign(trade.shares)}>
                  {trade.shares > 0 ? 'Buy' : 'Sell'}
                </b>
                <span className='truncate' title={trade.name}>
                  {formatNumber(quantity)} × {trade.name}
                </span>
                <b title='Average fill per share'>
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
        <p className='muted px-4 pb-3'>No completed share trades yet.</p>
      )}
    </section>
  );
};

import { DateTime } from 'luxon';

import IndexChart from '#src/components/market/index-chart.js';
import formatNumber from '#src/functions/format-number.js';

export default ({ supply }) => {
  const {
    level,
    growth,
    change,
    asOf,
    reserveCredits,
    reserveShares,
    reservePercent,
    passThrough,
    monthlyCap,
    history
  } = supply;
  const percent = value =>
    formatNumber(value, { style: 'percent', maximumFractionDigits: 3 });
  const date = DateTime.fromISO(asOf, { zone: 'America/Chicago' }).toFormat(
    'MMM d'
  );
  return (
    <details className='credit-supply panel'>
      <summary>
        <b>Credit supply index</b>
        {history.length > 0 && <IndexChart label='supply' history={history} />}
        <strong>
          {formatNumber(level, {
            minimumFractionDigits: 3,
            maximumFractionDigits: 3
          })}
        </strong>
        <span data-trend={Math.sign(change)}>
          {change > 0 ? '+' : ''}
          {percent(change)} <small>30D</small>
        </span>
      </summary>
      <div className='supply-detail'>
        <dl>
          <div>
            <dt>Supply / player · 30D</dt>
            <dd data-trend={Math.sign(growth)}>
              {growth > 0 ? '+' : ''}
              {percent(growth)}
            </dd>
          </div>
          <div>
            <dt>TOTAL held</dt>
            <dd>
              {formatNumber(reserveShares)}{' '}
              {reserveShares === 1 ? 'share' : 'shares'}
            </dd>
          </div>
          <div>
            <dt>Reserve cash</dt>
            <dd>
              {formatNumber(reserveCredits, { minimumFractionDigits: 2 })} cr
            </dd>
          </div>
        </dl>
        <p>
          Starting at 100, the index raises Elo price targets by{' '}
          {percent(passThrough)} of positive credit growth per active player,
          capped at {percent(monthlyCap)} over 30 days. The adjustment is spread
          across daily updates.
        </p>
        <p>
          The house sets aside {reservePercent}% of match, daily and season
          rewards to buy TOTAL. Players keep their full rewards. Promotions and
          trading are excluded.
        </p>
        <small>As of {date} · Daily at 4 am CT after live matches end</small>
      </div>
    </details>
  );
};

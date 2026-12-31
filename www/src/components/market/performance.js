import formatMarketChange from '#src/functions/format-market-change.js';
import formatNumber from '#src/functions/format-number.js';

export default ({ performance }) =>
  performance.length > 0 ? (
    <section
      className='panel portfolio-performance'
      aria-label='Portfolio performance'
    >
      <h2>Portfolio performance</h2>
      {performance.map(({ days, change, rate }) => (
        <div key={days}>
          <span>{{ 1: '1D', 7: '1W', 30: '1M' }[days]}</span>
          <b data-trend={Math.sign(change)}>
            {formatNumber(change, { signDisplay: 'exceptZero' })} cr
          </b>
          <strong data-trend={Math.sign(change)}>
            {rate === null ? '—' : formatMarketChange(rate)}
          </strong>
        </div>
      ))}
    </section>
  ) : null;

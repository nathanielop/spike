import IndexChart from '#src/components/market/index-chart.js';
import formatMarketChange from '#src/functions/format-market-change.js';
import formatNumber from '#src/functions/format-number.js';

export default ({ indices, onSelect }) => (
  <section className='market-indices' aria-label='Market indices'>
    {indices.map(index => {
      const { symbol, name, level, history } = index;
      const open = history[0]?.open;
      const rate = open ? (level - open) / open : null;
      return (
        <button
          key={symbol}
          className='panel index-card'
          onclick={() => onSelect(index)}
          aria-label={
            name +
            ' Index · ' +
            (level ?? 'No history') +
            (rate === null
              ? ''
              : ' · ' +
                formatMarketChange(rate) +
                ' over ' +
                history.length +
                ' sessions')
          }
        >
          <span className='index-name'>
            {name}
            <span aria-hidden='true'>
              {history.length > 0 && <small>{history.length} sessions</small>}{' '}
              ↗
            </span>
          </span>
          <div>
            <b>
              {level === null
                ? '—'
                : formatNumber(level, { minimumFractionDigits: 2 })}
            </b>
            {rate !== null && (
              <strong data-trend={Math.sign(rate)}>
                {formatMarketChange(rate)}
              </strong>
            )}
          </div>
          <IndexChart label={symbol} history={history} />
        </button>
      );
    })}
  </section>
);

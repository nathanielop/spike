import formatNumber from '#src/functions/format-number.js';

export default ({ trades }) => (
  <section>
    <h2 className='font-bold text-xl mb-3'>My recent trades</h2>
    <div className='panel divide-y'>
      {trades.map(trade => (
        <div
          key={trade.id}
          className='flex gap-2 justify-between items-center p-4 text-sm'
        >
          <div className='min-w-0'>
            <b className='block truncate'>{trade.name}</b>
            <span className='muted'>
              {trade.isRepricingSale
                ? 'Auto-sold'
                : trade.shares > 0
                  ? 'Bought'
                  : 'Sold'}{' '}
              {formatNumber(Math.abs(trade.shares))} · Avg{' '}
              {formatNumber(trade.total / Math.abs(trade.shares), {
                maximumFractionDigits: 2
              })}{' '}
              cr
            </span>
            {trade.isRepricingSale && (
              <small className='block muted'>Market repricing</small>
            )}
          </div>
          <div className='text-right shrink-0'>
            <b>
              {formatNumber(-Math.sign(trade.shares) * trade.total, {
                signDisplay: 'always'
              })}{' '}
              cr
            </b>
            <div className='muted'>
              {new Date(trade.createdAt).toLocaleDateString()}
            </div>
          </div>
        </div>
      ))}
    </div>
  </section>
);

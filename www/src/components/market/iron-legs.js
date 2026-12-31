import formatNumber from '#src/functions/format-number.js';

export default ({ legs }) => (
  <ol className='iron-legs' aria-label='Option legs'>
    {legs.map(({ strike, side, sign }, i) => (
      <li key={i}>
        <span data-trend={sign}>{sign > 0 ? 'Buy' : 'Sell'}</span>{' '}
        <b>
          {formatNumber(strike)}
          {side === 'put' ? 'P' : 'C'}
        </b>
      </li>
    ))}
  </ol>
);

import formatGreek from '#src/functions/format-greek.js';
import formatNumber from '#src/functions/format-number.js';

export default ({ quotes, selected, onSelect, spot }) => (
  <div role='group' aria-label='Option chain' className='strike-table'>
    <div className='strike-row'>
      <span>
        {selected.wingWidth != null
          ? 'Center'
          : selected.shortStrike == null
            ? 'Strike'
            : 'Long / Short'}
      </span>
      <span>Bid</span>
      <span>Ask</span>
      <span>Delta</span>
      <span>Gamma</span>
      <span>Theta</span>
      <span>Vega</span>
    </div>
    {quotes.map(quote => (
      <button
        key={quote.strike}
        type='button'
        className='strike-row'
        data-atm={String(quote.strike === spot)}
        aria-pressed={String(selected === quote)}
        onclick={() => onSelect(quote.strike)}
      >
        <b>
          {formatNumber(quote.strike)}
          {quote.shortStrike != null && ' / ' + formatNumber(quote.shortStrike)}
        </b>
        {quote.isShort ? (
          <>
            <strong>{formatNumber(quote.wingWidth - quote.ask)}</strong>
            <span>{formatNumber(quote.wingWidth - quote.bid)}</span>
          </>
        ) : (
          <>
            <span>{formatNumber(quote.bid)}</span>
            <strong>{formatNumber(quote.ask)}</strong>
          </>
        )}
        <span>{formatGreek(quote.delta)}</span>
        <span>{formatGreek(quote.gamma)}</span>
        <span>{formatGreek(quote.theta)}</span>
        <span>{formatGreek(quote.vega)}</span>
      </button>
    ))}
  </div>
);

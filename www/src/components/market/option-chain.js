import { useState } from 'endr';

import OptionTicket from '#src/components/market/option-ticket.js';
import StrikeTable from '#src/components/market/strike-table.js';
import Notice from '#src/components/notice.js';
import greekQuery from '#src/constants/greek-query.js';
import optionKinds from '#src/constants/option-kinds.js';
import formatNumber from '#src/functions/format-number.js';
import useGameUpdates from '#src/hooks/use-game-updates.js';
import usePave from '#src/hooks/use-pave.js';

export default ({ player, games, setGames, strategy, setStrategy, trade }) => {
  const [strike, setStrike] = useState();
  const [width, setWidth] = useState();
  const { data, error, execute } = usePave({
    skip: true,
    query: {
      optionMarket: {
        $: { playerId: player.id, games },
        credits: {},
        priceId: {},
        lastOptionId: {},
        sharePrice: {},
        iv: {},
        inPlay: {},
        isActive: {},
        quotes: {
          kind: {},
          strike: {},
          shortStrike: {},
          ask: {},
          bid: {},
          maxPayout: {},
          ...greekQuery
        }
      }
    }
  });
  useGameUpdates(execute);
  if (error) {
    return (
      <div>
        <Notice>{error}</Notice>
        <button className='secondary' onclick={() => execute()}>
          Refresh quotes
        </button>
      </div>
    );
  }
  const market = data?.optionMarket;
  if (!market) {
    return (
      <p role='status' className='muted'>
        Loading options…
      </p>
    );
  }
  if (market.inPlay || !market.isActive || !market.quotes.length) {
    return (
      <p role='status' className='muted'>
        No active quotes.
      </p>
    );
  }
  const kinds = Object.keys(optionKinds).filter(kind =>
    market.quotes.some(quote => quote.kind === kind)
  );
  const kind = kinds.includes(strategy) ? strategy : kinds[0];
  const chain = market.quotes.filter(q => q.kind === kind);
  const spread = chain[0].shortStrike != null;
  const widths = [...new Set(chain.map(q => q.maxPayout))].sort(
    (a, b) => a - b
  );
  const selectedWidth = widths.includes(width) ? width : widths[0];
  const quotes = spread
    ? chain.filter(q => q.maxPayout === selectedWidth)
    : chain;
  const quote =
    quotes.find(q => q.strike === strike) ??
    quotes.reduce((a, b) =>
      Math.abs(a.strike - market.sharePrice) <=
      Math.abs(b.strike - market.sharePrice)
        ? a
        : b
    );
  return (
    <>
      <div className='option-fields'>
        <label>
          Strategy
          <select
            className='field'
            onchange={event => {
              setStrategy(event.target.value);
              setWidth();
            }}
          >
            {kinds.map(value => (
              <option key={value} value={value} selected={value === kind}>
                {optionKinds[value]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Expiry
          <select
            className='field'
            onchange={e => setGames(Number(e.target.value))}
          >
            {[3, 5, 10].map(n => (
              <option key={n} value={n} selected={games === n}>
                {n} games
              </option>
            ))}
          </select>
        </label>
        {spread && (
          <label>
            Width
            <select
              className='field'
              onchange={event => setWidth(Number(event.target.value))}
            >
              {widths.map(w => (
                <option key={w} value={w} selected={w === selectedWidth}>
                  {formatNumber(w)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className='flex justify-between gap-2 text-sm text-slate-600'>
        <b>
          IV / game{' '}
          {formatNumber(market.iv, {
            style: 'percent',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
          })}
        </b>
        <span>{formatNumber(market.credits)} cr available</span>
      </div>
      <StrikeTable
        quotes={quotes}
        selected={quote}
        onSelect={setStrike}
        spot={market.sharePrice}
      />
      <OptionTicket
        player={player}
        games={games}
        market={market}
        quote={quote}
        trade={trade}
      />
    </>
  );
};

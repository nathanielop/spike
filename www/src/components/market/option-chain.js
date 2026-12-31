import { useState } from 'endr';

import IronLegs from '#src/components/market/iron-legs.js';
import OptionTicket from '#src/components/market/option-ticket.js';
import StrikeTable from '#src/components/market/strike-table.js';
import Notice from '#src/components/notice.js';
import greekQuery from '#src/constants/greek-query.js';
import optionKinds from '#src/constants/option-kinds.js';
import formatNumber from '#src/functions/format-number.js';
import getOptionLegs from '#src/functions/get-option-legs.js';
import useGameUpdates from '#src/hooks/use-game-updates.js';
import usePave from '#src/hooks/use-pave.js';

const choices = (quotes, key) =>
  [...new Set(quotes.map(quote => quote[key]))].sort((a, b) => a - b);

export default ({
  player,
  games,
  setGames,
  strategy,
  setStrategy,
  selling,
  setSelling,
  trade
}) => {
  const [radius, setRadius] = useState();
  const [strike, setStrike] = useState();
  const [width, setWidth] = useState();
  const { data, error, execute } = usePave({
    skip: true,
    query: {
      optionMarket: {
        $: {
          ...(player.symbol
            ? { fundSymbol: player.symbol }
            : { playerId: player.id }),
          games
        },
        credits: {},
        priceId: {},
        lastOptionId: {},
        sharePrice: {},
        iv: {},
        maxMove: {},
        inPlay: {},
        isActive: {},
        quotes: {
          kind: {},
          strike: {},
          shortStrike: {},
          bodyRadius: {},
          wingWidth: {},
          isShort: {},
          ask: {},
          bid: {},
          maxPayout: {},
          ...greekQuery
        }
      }
    }
  });
  useGameUpdates(execute, true, player.symbol ? 'market' : 'games');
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
  const iron = kind === 'ironCondor' || kind === 'ironButterfly';
  const chain = market.quotes.filter(
    q => q.kind === kind && q.isShort === (iron && selling)
  );
  const radii = choices(chain, 'bodyRadius');
  const selectedRadius = radii.includes(radius) ? radius : radii[0];
  const contracts = chain.filter(q => q.bodyRadius === selectedRadius);
  const spread = contracts[0].shortStrike != null;
  const widths = choices(contracts, 'maxPayout');
  const selectedWidth = widths.includes(width)
    ? width
    : iron && widths.length > 1
      ? widths[1]
      : widths[0];
  const quotes =
    spread || iron
      ? contracts.filter(q => q.maxPayout === selectedWidth)
      : contracts;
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
              setRadius();
              setStrike();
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
                {n} {player.symbol ? 'club games' : 'games'}
              </option>
            ))}
          </select>
        </label>
        {iron && (
          <label>
            Side
            <select
              className='field'
              onchange={event => setSelling(event.target.value === 'sell')}
            >
              <option value='buy' selected={!selling}>
                Buy
              </option>
              <option value='sell' selected={selling}>
                Sell
              </option>
            </select>
          </label>
        )}
        {kind === 'ironCondor' && (
          <label>
            Body width
            <select
              className='field'
              onchange={event => setRadius(Number(event.target.value))}
            >
              {radii.map(value => (
                <option
                  key={value}
                  value={value}
                  selected={value === selectedRadius}
                >
                  {formatNumber(2 * value)}
                </option>
              ))}
            </select>
          </label>
        )}
        {(spread || iron) && (
          <label>
            {iron ? 'Wing width' : 'Width'}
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
      <div className='option-workspace'>
        <div className='option-strikes'>
          <StrikeTable
            quotes={quotes}
            selected={quote}
            onSelect={setStrike}
            spot={market.sharePrice}
          />
          {iron && <IronLegs legs={getOptionLegs(quote)} />}
        </div>
        <OptionTicket
          player={player}
          games={games}
          market={market}
          quote={quote}
          trade={trade}
        />
      </div>
    </>
  );
};

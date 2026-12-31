import { useState } from 'endr';

import Input from '#src/components/input.js';
import OptionPosition from '#src/components/market/option-position.js';
import optionKinds from '#src/constants/option-kinds.js';
import formatOptionStrikes from '#src/functions/format-option-strikes.js';
import matchesMarketSearch from '#src/functions/matches-market-search.js';

export default ({ assets, portfolio, onUpdate, onBrowse }) => {
  const [term, setTerm] = useState('');
  const filter = rows =>
    rows.flatMap(position => {
      const asset = assets.find(row =>
        position.fundSymbol
          ? row.symbol === position.fundSymbol
          : row.player?.id === position.playerId
      );
      if (!asset) return [position];
      if (
        term.trim() &&
        !matchesMarketSearch(
          asset,
          term,
          [
            position.isShort ? 'Short' : 'Long',
            optionKinds[position.kind],
            position.strike,
            formatOptionStrikes(position)
          ].join(' ')
        )
      ) {
        return [];
      }
      return [
        {
          ...position,
          name:
            (asset.symbol ?? asset.ticker) +
            ' · ' +
            (asset.player ?? asset).name
        }
      ];
    });
  const open = filter(portfolio.positions);
  const closed = filter(portfolio.history);
  return (
    <section className='space-y-4'>
      {!!(portfolio.positions.length || portfolio.history.length) && (
        <Input
          className='w-full'
          type='search'
          aria-label='Search options'
          placeholder='Name, ticker, type or strike'
          value={term}
          oninput={e => setTerm(e.target.value)}
        />
      )}
      {open.length ? (
        <>
          <h2 className='font-bold text-xl'>Open positions</h2>
          {open.map(position => (
            <OptionPosition
              key={position.id + '-' + position.priceId + '-' + position.inPlay}
              position={position}
              onUpdate={onUpdate}
            />
          ))}
        </>
      ) : !term ? (
        <div className='panel p-6 text-center space-y-3'>
          <h2 className='font-bold text-xl'>No open options</h2>
          <button className='secondary' onclick={onBrowse}>
            Browse players
          </button>
        </div>
      ) : !closed.length ? (
        <p className='muted'>No matching options.</p>
      ) : null}
      {closed.length > 0 && (
        <>
          <h2 className='font-bold text-xl pt-2'>Closed positions</h2>
          {closed.map(position => (
            <OptionPosition key={'closed-' + position.id} position={position} />
          ))}
        </>
      )}
    </section>
  );
};

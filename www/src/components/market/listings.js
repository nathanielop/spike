import { useState } from 'endr';

import Input from '#src/components/input.js';
import PriceChart from '#src/components/market/price-chart.js';
import UserAvatar from '#src/components/user-avatar.js';
import formatNumber from '#src/functions/format-number.js';

export default ({ listings, owned, onSelect }) => {
  const [term, setTerm] = useState('');
  const [sort, setSort] = useState('name');
  const change = listing => {
    const last = listing.history.at(-1);
    return last?.change ?? 0;
  };
  const visible = listings
    .filter(
      ({ player, shares }) =>
        (!owned || shares > 0) &&
        player.name.toLowerCase().includes(term.trim().toLowerCase())
    )
    .sort((a, b) => {
      if (sort === 'price') return b.player.sharePrice - a.player.sharePrice;
      if (sort === 'change') return change(b) - change(a);
      if (sort === 'value') {
        return b.shares * b.player.sharePrice - a.shares * a.player.sharePrice;
      }
      return (
        Number(b.player.isActive) - Number(a.player.isActive) ||
        a.player.name.localeCompare(b.player.name)
      );
    });
  return (
    <section aria-label='Player stocks'>
      <div className='market-tools'>
        <Input
          type='search'
          aria-label='Find a player'
          placeholder='Find a player'
          value={term}
          oninput={e => setTerm(e.target.value)}
        />
        <select
          className='field'
          aria-label='Sort listings'
          onchange={e => setSort(e.target.value)}
        >
          <option value='name'>Name</option>
          <option value='price'>Price ↓</option>
          <option value='change'>Change ↓</option>
          <option value='value'>Holding ↓</option>
        </select>
      </div>
      <div className='panel market-list'>
        <div className='market-row'>
          <span>Player</span>
          <span>Daily</span>
          <span>Price / Δ</span>
          <span>Holding</span>
          <span />
        </div>
        {visible.map(listing => {
          const { player, shares, inPlay } = listing;
          const delta = change(listing);
          return (
            <button
              key={player.id}
              className='market-row'
              onclick={() => onSelect(listing)}
            >
              <span className='flex items-center gap-3 min-w-0'>
                <UserAvatar
                  player={player}
                  resetShadow
                  className='w-10 shrink-0'
                />
                <span className='min-w-0'>
                  <b className='block truncate'>{player.name}</b>
                  {inPlay ? (
                    <small>In play · Paused</small>
                  ) : (
                    !player.isActive && (
                      <small>{shares ? 'Sell only' : 'Inactive'}</small>
                    )
                  )}
                </span>
              </span>
              <PriceChart candles={listing.history} />
              <span>
                <b>{formatNumber(player.sharePrice)} cr</b>
                <small data-trend={Math.sign(delta)}>
                  {delta
                    ? formatNumber(delta, { signDisplay: 'always' }) + ' cr'
                    : '—'}
                </small>
              </span>
              <span>
                {shares ? (
                  <>
                    <b>{formatNumber(shares * player.sharePrice)} cr</b>
                    <small>
                      {formatNumber(shares)} {shares === 1 ? 'share' : 'shares'}
                    </small>
                  </>
                ) : (
                  '—'
                )}
              </span>
              <span className='market-action'>
                {inPlay || (!player.isActive && !shares) ? 'View' : 'Trade'}
              </span>
            </button>
          );
        })}
        {!visible.length && (
          <p className='muted text-center p-8'>
            {term
              ? 'No matching players.'
              : owned
                ? 'Buy your first share under All players.'
                : 'No players available.'}
          </p>
        )}
      </div>
    </section>
  );
};

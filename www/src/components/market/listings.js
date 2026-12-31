import { useState } from 'endr';

import Input from '#src/components/input.js';
import ColumnHeaders from '#src/components/market/column-headers.js';
import PriceChart from '#src/components/market/price-chart.js';
import UserAvatar from '#src/components/user-avatar.js';
import formatMarketChange from '#src/functions/format-market-change.js';
import formatNumber from '#src/functions/format-number.js';
import getMarketRows from '#src/functions/get-market-rows.js';
import marketCategory from '#src/functions/market-category.js';

export default ({
  listings,
  day,
  owned,
  funds,
  onSelect,
  showInactive,
  setShowInactive
}) => {
  const [term, setTerm] = useState('');
  const [category, setCategory] = useState('All');
  const searching = !!term.trim() && !owned && category === 'All';
  const filtered = listings.filter(row => {
    if (searching || owned) return true;
    if (!funds) return !!row.player;
    return (
      row.symbol && (category === 'All' || marketCategory(row) === category)
    );
  });
  const [sort, setSort] = useState({ field: 'name', descending: false });
  const visible = getMarketRows(filtered, {
    ...sort,
    term,
    owned,
    showInactive,
    start: day.startOf('week').toMillis(),
    end: day.startOf('week').plus({ weeks: 1 }).toMillis()
  });
  const placeholder = owned
    ? 'Find a holding or ticker'
    : category === 'All'
      ? 'Name or ticker'
      : 'Fund or ticker';
  return (
    <section
      aria-label={
        searching
          ? 'Search results'
          : owned
            ? 'My holdings'
            : funds
              ? 'ETFs'
              : 'Player stocks'
      }
    >
      <div className='market-tools'>
        <Input
          type='search'
          aria-label={placeholder}
          placeholder={placeholder}
          value={term}
          oninput={e => setTerm(e.target.value)}
        />
        {!owned && (!funds || searching) && (
          <button
            className='market-inactive'
            role='switch'
            aria-label='Show inactive players'
            aria-checked={String(showInactive)}
            onclick={() => setShowInactive(!showInactive)}
          >
            Show inactive
            <span aria-hidden='true' />
          </button>
        )}
      </div>
      {funds && (
        <div className='fund-filter' role='group' aria-label='ETF category'>
          {['All', 'Market', 'Stats', 'Departments', 'Leveraged'].map(value => (
            <button
              key={value}
              aria-pressed={String(value === category)}
              onclick={() => setCategory(value)}
            >
              {value}
            </button>
          ))}
        </div>
      )}
      {term.trim() && (
        <div className='market-results'>
          <span role='status'>
            {visible.length} {visible.length === 1 ? 'match' : 'matches'}
            {searching ? ' across players and ETFs' : ''}
          </span>
          <button onclick={() => setTerm('')}>Clear</button>
        </div>
      )}
      <div className='panel market-list'>
        <ColumnHeaders
          sort={sort}
          onSort={setSort}
          label={owned || searching ? 'Asset' : funds ? 'ETF' : 'Player'}
        />
        <div className='market-rows'>
          {visible.map((listing, index) => {
            const {
              player,
              symbol,
              shares,
              holdingValue,
              inPlay,
              isSelf,
              weekChange
            } = listing;
            const asset = player ?? listing;
            return (
              <button
                key={`${index}:${symbol ?? player.id}`}
                className='market-row'
                data-fund={symbol ? 'true' : undefined}
                onclick={() => onSelect(listing)}
              >
                <span className='flex items-center gap-3 min-w-0'>
                  {player ? (
                    <UserAvatar
                      player={player}
                      resetShadow
                      className='w-10 shrink-0'
                    />
                  ) : (
                    <span
                      className='fund-icon'
                      data-leveraged={String(asset.leverage > 1)}
                      aria-hidden='true'
                    >
                      {asset.leverage > 1 ? '2×' : 'ETF'}
                    </span>
                  )}
                  <span className='min-w-0'>
                    <b className='block truncate'>{asset.name}</b>
                    <small
                      className={symbol ? 'fund-provider' : 'block truncate'}
                    >
                      <span className='asset-ticker'>
                        {symbol ?? listing.ticker}
                      </span>
                      {isSelf ? ' · You' : ''}
                      {inPlay ? (
                        ' · Paused'
                      ) : !asset.isActive ? (
                        shares ? (
                          ' · Sell only'
                        ) : symbol ? (
                          ' · Waiting'
                        ) : (
                          ' · Inactive'
                        )
                      ) : symbol ? (
                        <span className='issuer-name'>{asset.issuer}</span>
                      ) : (
                        ''
                      )}
                    </small>
                  </span>
                </span>
                <span className='market-price'>
                  <PriceChart candles={listing.history.slice(-12)} />
                  <b>{formatNumber(asset.sharePrice)} cr</b>
                </span>
                <b data-trend={Math.sign(weekChange)}>
                  {formatMarketChange(weekChange)}
                </b>
                <span>
                  {shares ? (
                    <>
                      <b>{formatNumber(holdingValue)} cr</b>
                      <small>
                        {formatNumber(shares)}{' '}
                        {shares === 1 ? 'share' : 'shares'}
                      </small>
                    </>
                  ) : (
                    '—'
                  )}
                </span>
                <span className='market-action'>
                  {inPlay || (!asset.isActive && !shares) ? 'View' : 'Trade'}
                </span>
              </button>
            );
          })}
        </div>
        {!visible.length && (
          <p className='muted text-center p-8'>
            {term
              ? 'No matches.'
              : owned
                ? 'Buy your first share under Players or ETFs.'
                : 'No players available.'}
          </p>
        )}
      </div>
    </section>
  );
};

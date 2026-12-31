import { useState } from 'endr';

import Input from '#src/components/input.js';
import ColumnHeaders from '#src/components/market/column-headers.js';
import PriceChart from '#src/components/market/price-chart.js';
import UserAvatar from '#src/components/user-avatar.js';
import formatMarketChange from '#src/functions/format-market-change.js';
import formatNumber from '#src/functions/format-number.js';
import getMarketRows from '#src/functions/get-market-rows.js';

export default ({
  listings,
  day,
  owned,
  onSelect,
  showInactive,
  setShowInactive
}) => {
  const [term, setTerm] = useState('');
  const [sort, setSort] = useState({ field: 'name', descending: false });
  const visible = getMarketRows(listings, {
    ...sort,
    term,
    owned,
    showInactive,
    start: day.toMillis(),
    end: day.plus({ days: 1 }).toMillis()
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
        {!owned && (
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
      <div className='panel market-list'>
        <ColumnHeaders sort={sort} onSort={setSort} />
        <div className='market-rows'>
          {visible.map((listing, index) => {
            const { player, shares, holdingValue, inPlay, isSelf, dayChange } =
              listing;
            return (
              <button
                key={`${index}:${player.id}`}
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
                    {isSelf ? (
                      <small>You · View only</small>
                    ) : inPlay ? (
                      <small>In play · Paused</small>
                    ) : (
                      !player.isActive && (
                        <small>{shares ? 'Sell only' : 'Inactive'}</small>
                      )
                    )}
                  </span>
                </span>
                <span className='market-price'>
                  <PriceChart candles={listing.history} />
                  <b>{formatNumber(player.sharePrice)} cr</b>
                </span>
                <b data-trend={Math.sign(dayChange)}>
                  {formatMarketChange(dayChange)}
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
                  {isSelf || inPlay || (!player.isActive && !shares)
                    ? 'View'
                    : 'Trade'}
                </span>
              </button>
            );
          })}
        </div>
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

import { useEffect, useRef, useState } from 'endr';

import FundInfo from '#src/components/market/fund-info.js';
import OptionOrder from '#src/components/market/option-order.js';
import PriceHistory from '#src/components/market/price-history.js';
import ShareOrder from '#src/components/market/share-order.js';
import UserAvatar from '#src/components/user-avatar.js';
import formatNumber from '#src/functions/format-number.js';
import useTrade from '#src/hooks/use-trade.js';

export default ({
  listing,
  credits,
  demandLevels,
  lastTradeId,
  onClose,
  onUpdate
}) => {
  const dialog = useRef();
  const { player, inPlay, isSelf, symbol } = listing;
  const asset = player ?? listing;
  const [options, setOptions] = useState(false);
  const quote = symbol
    ? [
        listing.priceId,
        ...listing.members.map(row =>
          [row.pooledMicros, row.outstanding, row.housePremium].join('/')
        )
      ].join(':')
    : asset.sharePrice + '/' + listing.outstanding;
  const [reviewed, setReviewed] = useState(quote);
  const trade = useTrade(onUpdate, onClose);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby='trade-name'
      data-options={String(options)}
      className='trade-slip panel m-auto w-[min(94vw,31rem)] max-h-[94dvh] text-[#101a30] backdrop:bg-[#101a30]/75'
      oncancel={event => {
        event.preventDefault();
        if (!trade.isLoading) onClose();
      }}
    >
      <div className='flex items-center gap-3 mb-3'>
        {player ? (
          <UserAvatar player={player} className='w-12 shrink-0' resetShadow />
        ) : (
          <span className='fund-icon'>ETF</span>
        )}
        <div className='min-w-0 grow'>
          <h2 id='trade-name' className='font-extrabold text-xl truncate'>
            {asset.name}
          </h2>
          <p className='muted'>
            {!symbol && listing.ticker + ' · '}
            {symbol
              ? `${symbol} · ${formatNumber(asset.sharePrice)} cr`
              : options
                ? `Game price · ${formatNumber(listing.gamePrice)} cr`
                : `${formatNumber(player.sharePrice)} cr per share`}
          </p>
        </div>
        <button
          className='w-11 h-11 rounded-full bg-slate-100 text-2xl shrink-0'
          disabled={trade.isLoading}
          aria-label='Close quote'
          onclick={onClose}
        >
          ×
        </button>
      </div>
      {symbol && <FundInfo fund={listing} expanded={!options} />}
      {!isSelf && (asset.isActive || player) && (
        <div className='trade-tabs' role='group' aria-label='Trade type'>
          {['Shares', 'Options'].map((name, i) => (
            <button
              key={name}
              disabled={trade.isLoading}
              aria-pressed={String(options === !!i)}
              onclick={() => setOptions(!!i)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {!options && <PriceHistory listing={listing} />}
      {trade.error && (
        <p role='alert' className='text-red-700 text-sm mb-3'>
          {trade.error.message}
        </p>
      )}
      {inPlay ? (
        <p role='status' className='font-bold'>
          Trading resumes when the match ends.
        </p>
      ) : !options && reviewed !== quote ? (
        <button className='secondary w-full' onclick={() => setReviewed(quote)}>
          Quote updated · Review at {formatNumber(asset.sharePrice)} cr
        </button>
      ) : options ? (
        <OptionOrder player={asset} trade={trade} />
      ) : (
        <ShareOrder
          listing={listing}
          demandLevels={demandLevels}
          credits={credits}
          lastTradeId={lastTradeId}
          trade={trade}
        />
      )}
    </dialog>
  );
};

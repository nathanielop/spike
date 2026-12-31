import { useState } from 'endr';

import OrderQuantity from '#src/components/market/order-quantity.js';
import formatNumber from '#src/functions/format-number.js';
import getShareQuote from '#src/functions/get-share-quote.js';

export default ({ listing, credits, demandLevels, lastTradeId, trade }) => {
  const { symbol, shares } = listing;
  const player = listing.player ?? listing;
  const [action, setAction] = useState(player.isActive ? 'buy' : 'sell');
  const [amount, setAmount] = useState('1');
  const buying = action === 'buy';
  const quantity = /^\d+$/.test(amount) ? Number(amount) : 0;
  const { maximum, valid, total, price } = getShareQuote({
    listing,
    credits,
    demandLevels,
    quantity,
    buying
  });

  const submit = event => {
    event.preventDefault();
    if (!valid || trade.isLoading) return;
    trade.execute({
      query: {
        tradeShares: {
          $: {
            ...(symbol
              ? { fundSymbol: symbol, priceId: listing.priceId }
              : { playerId: player.id }),
            quantity,
            action,
            expectedPrice: player.sharePrice,
            expectedTotal: total,
            lastTradeId
          }
        }
      },
      message: `${buying ? 'Bought' : 'Sold'} ${formatNumber(quantity)} ${quantity === 1 ? 'share' : 'shares'} of ${player.name} for ${formatNumber(total)} cr.`
    });
  };
  return (
    <form onsubmit={submit}>
      <p className='text-sm flex justify-between gap-2 mb-3'>
        <span>{formatNumber(credits)} cr available</span>
        <span>{formatNumber(shares)} owned</span>
      </p>
      {!player.isActive && !shares ? (
        <p className='muted'>
          {symbol
            ? 'New trades open once the fund has enough players.'
            : 'Trading is unavailable while this player is inactive.'}
        </p>
      ) : (
        <fieldset disabled={trade.isLoading}>
          <div className='segments'>
            {['buy', 'sell'].map(side => (
              <button
                key={side}
                type='button'
                disabled={side === 'buy' ? !player.isActive : !shares}
                className='capitalize disabled:opacity-40'
                aria-pressed={String(side === action)}
                onclick={() => {
                  setAmount('1');
                  setAction(side);
                }}
              >
                {side}
              </button>
            ))}
          </div>
          <OrderQuantity
            label='Shares'
            amount={amount}
            onChange={setAmount}
            maximum={maximum}
          />
          {valid && (
            <div
              className='flex justify-between text-xs text-slate-600 gap-2'
              aria-live='polite'
            >
              <span>
                Avg fill{' '}
                {formatNumber(total / quantity, { maximumFractionDigits: 2 })}{' '}
                cr
              </span>
              <span>
                {symbol
                  ? 'Basket demand ' +
                    formatNumber(total - quantity * price, {
                      signDisplay: 'exceptZero'
                    }) +
                    ' cr'
                  : 'After trade ' + formatNumber(price) + ' cr'}
              </span>
            </div>
          )}
          {!maximum && (
            <p role='alert' className='text-red-700 text-sm'>
              {buying
                ? 'Not enough credits to buy a share.'
                : 'No shares available.'}
            </p>
          )}
          <button
            type='submit'
            className='primary w-full'
            disabled={!valid || trade.isLoading}
          >
            {trade.isLoading
              ? 'Trading…'
              : (buying ? 'Buy' : 'Sell') +
                (valid ? ` for ${formatNumber(total)} cr` : '')}
          </button>
        </fieldset>
      )}
    </form>
  );
};

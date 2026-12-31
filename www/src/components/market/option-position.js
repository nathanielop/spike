import { useState } from 'endr';

import Greeks from '#src/components/market/greeks.js';
import optionKinds from '#src/constants/option-kinds.js';
import formatNumber from '#src/functions/format-number.js';
import useTrade from '#src/hooks/use-trade.js';

export default ({ position, onUpdate }) => {
  const [review, setReview] = useState(false);
  const {
    id,
    name,
    kind,
    strike,
    shortStrike,
    status,
    payout,
    inPlay,
    sharePrice,
    entryPrice,
    ask,
    bid,
    quantity,
    remaining,
    games,
    priceId,
    closedAt
  } = position;
  const open = status === 'open';
  const cost = ask * quantity;
  const value = open ? bid * quantity : payout;
  const profit = value - cost;
  const selling = review && !inPlay && bid > 0;
  const { execute, error, isLoading } = useTrade(onUpdate, () =>
    setReview(false)
  );
  return (
    <div className='panel option-position'>
      <div className='flex gap-4 justify-between'>
        <div className='min-w-0'>
          <h3 className='font-bold truncate'>{name}</h3>
          <div className='text-sm'>
            {formatNumber(quantity)} × {optionKinds[kind]} ·{' '}
            {formatNumber(strike)}
            {shortStrike != null && ' / ' + formatNumber(shortStrike)} cr
          </div>
        </div>
        <div className='text-right'>
          <b className='block'>{formatNumber(value)} cr</b>
          <small data-trend={Math.sign(profit)}>
            {formatNumber(profit, { signDisplay: 'exceptZero' })} cr
          </small>
        </div>
      </div>
      {open && <Greeks values={position} quantity={quantity} />}
      <div className='flex items-center justify-between gap-3 mt-3'>
        <div className='text-sm text-slate-600'>
          <b>
            {open
              ? remaining + ' of ' + games + ' games left'
              : (position.isRepricingSale
                  ? 'Auto-sold · Market repricing'
                  : status === 'sold'
                    ? 'Sold'
                    : 'Expired') +
                ' · ' +
                new Date(closedAt).toLocaleDateString()}
          </b>
          <div>
            Debit {formatNumber(cost)} cr · {formatNumber(entryPrice)} →{' '}
            {formatNumber(sharePrice)}
          </div>
        </div>
        {open &&
          !selling &&
          (inPlay || !bid ? (
            <span className='text-sm font-bold'>
              {inPlay ? 'In play · Paused' : 'No bid'}
            </span>
          ) : (
            <button className='secondary' onclick={() => setReview(true)}>
              Sell for {formatNumber(value)} cr
            </button>
          ))}
      </div>
      {selling && (
        <div className='border-t mt-3 pt-3 space-y-3'>
          <p className='text-sm'>
            Close {formatNumber(quantity)} × {formatNumber(bid)} cr · Credit{' '}
            {formatNumber(value)} cr
          </p>
          <div className='flex gap-2'>
            <button
              className='secondary'
              disabled={isLoading}
              onclick={() => setReview(false)}
            >
              Keep
            </button>
            <button
              className='primary grow'
              disabled={isLoading}
              onclick={() =>
                execute({
                  query: {
                    closeOption: { $: { id, expectedBid: bid, priceId } }
                  },
                  message: `Sold ${optionKinds[kind].toLowerCase()} on ${name} for ${formatNumber(value)} cr.`
                })
              }
            >
              {isLoading ? 'Selling…' : 'Confirm sale'}
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role='alert' className='text-red-700 text-sm mt-2'>
          {error.message}
        </p>
      )}
    </div>
  );
};

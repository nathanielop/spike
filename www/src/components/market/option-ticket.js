import { useState } from 'endr';

import Greeks from '#src/components/market/greeks.js';
import OrderQuantity from '#src/components/market/order-quantity.js';
import optionKinds from '#src/constants/option-kinds.js';
import formatNumber from '#src/functions/format-number.js';

export default ({ player, market, quote, games, trade }) => {
  const [amount, setAmount] = useState('1');
  const { priceId, lastOptionId, credits } = market;
  const { kind, strike, shortStrike, ask, maxPayout } = quote;
  const maximum = Math.min(2147483647, Math.floor(credits / ask));
  const quantity = /^\d+$/.test(amount) ? Number(amount) : 0;
  const valid = quantity >= 1 && quantity <= maximum;
  const breakEven = strike + (kind.startsWith('call') ? ask : -ask);
  const total = ask * quantity;
  const submit = event => {
    event.preventDefault();
    if (!valid || trade.isLoading) return;
    trade.execute({
      query: {
        openOption: {
          $: {
            playerId: player.id,
            games,
            kind,
            strike,
            shortStrike,
            quantity,
            expectedAsk: ask,
            priceId,
            lastOptionId
          }
        }
      },
      message: `${optionKinds[kind]} on ${player.name} opened for ${formatNumber(total)} cr.`
    });
  };
  return (
    <form className='option-ticket' onsubmit={submit}>
      <div
        className='selected-greeks'
        data-multiple={String(valid && quantity > 1)}
      >
        <Greeks values={quote} quantity={valid ? quantity : 1} />
      </div>
      <div>
        <OrderQuantity
          label='Contracts'
          amount={amount}
          onChange={setAmount}
          maximum={maximum}
        />
        {!maximum && (
          <p role='alert' className='text-sm text-red-700 mt-1'>
            Insufficient credits.
          </p>
        )}
      </div>
      <div className='option-prices' aria-live='polite'>
        <div>
          Break-even<b>{formatNumber(breakEven)} cr</b>
        </div>
        <div>
          Max loss
          <b data-trend='-1'>{valid ? formatNumber(total) + ' cr' : '—'}</b>
        </div>
        <div>
          Max profit
          <b data-trend='1'>
            {valid ? formatNumber((maxPayout - ask) * quantity) + ' cr' : '—'}
          </b>
        </div>
      </div>
      <button
        className='primary w-full'
        type='submit'
        disabled={!valid || trade.isLoading}
      >
        {trade.isLoading
          ? 'Buying…'
          : 'Buy ' +
            optionKinds[kind].toLowerCase() +
            (valid ? ' for ' + formatNumber(total) + ' cr' : '')}
      </button>
    </form>
  );
};

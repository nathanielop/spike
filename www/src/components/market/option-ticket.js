import { useState } from 'endr';

import Greeks from '#src/components/market/greeks.js';
import OptionPayoff from '#src/components/market/option-payoff.js';
import OrderQuantity from '#src/components/market/order-quantity.js';
import optionKinds from '#src/constants/option-kinds.js';
import formatNumber from '#src/functions/format-number.js';
import getOptionProfile from '#src/functions/get-option-profile.js';

export default ({ player, market, quote, games, trade }) => {
  const [amount, setAmount] = useState('1');
  const { priceId, lastOptionId, credits } = market;
  const {
    kind,
    strike,
    shortStrike,
    bodyRadius,
    wingWidth,
    isShort,
    ask,
    maxPayout
  } = quote;
  const maximum = Math.min(2147483647, Math.floor(credits / ask));
  const quantity = /^\d+$/.test(amount) ? Number(amount) : 0;
  const valid = quantity >= 1 && quantity <= maximum;
  const profile = getOptionProfile(quote, valid ? quantity : 1);
  const { breakEvens, premium } = profile;
  const action = (isShort ? 'Sell ' : 'Buy ') + optionKinds[kind].toLowerCase();
  const total = ask * quantity;
  const submit = event => {
    event.preventDefault();
    if (!valid || trade.isLoading) return;
    trade.execute({
      query: {
        openOption: {
          $: {
            ...(player.symbol
              ? { fundSymbol: player.symbol }
              : { playerId: player.id }),
            games,
            kind,
            strike,
            shortStrike,
            bodyRadius,
            wingWidth,
            isShort,
            quantity,
            expectedAsk: ask,
            priceId,
            lastOptionId
          }
        }
      },
      message: isShort
        ? `Sold ${optionKinds[kind].toLowerCase()} on ${player.name} · ${formatNumber(total)} cr reserved.`
        : `${optionKinds[kind]} on ${player.name} opened for ${formatNumber(total)} cr.`
    });
  };
  return (
    <form className='option-ticket' onsubmit={submit}>
      <OptionPayoff
        key={[
          kind,
          strike,
          shortStrike,
          bodyRadius,
          wingWidth,
          isShort,
          ask,
          market.sharePrice
        ].join('/')}
        profile={profile}
        spot={market.sharePrice}
        limit={market.maxMove * games}
        range={Math.max(
          3,
          Math.ceil(market.iv * market.sharePrice * Math.sqrt(games) * 0.75)
        )}
        fund={!!player.symbol}
      />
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
          Break-even (cr)
          <b>{breakEvens.map(p => formatNumber(p)).join(' / ')}</b>
        </div>
        <div>
          {isShort ? 'Max loss held' : 'Max loss'}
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
          ? 'Trading…'
          : action +
            (valid
              ? ' for ' +
                formatNumber(premium * quantity) +
                (isShort ? ' cr credit' : ' cr')
              : '')}
      </button>
    </form>
  );
};

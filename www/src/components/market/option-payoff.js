import { useState } from 'endr';

import formatNumber from '#src/functions/format-number.js';

export default ({ profile, spot, range, limit, fund }) => {
  const { legs, profit, breakEvens } = profile;
  const [price, setPrice] = useState(spot);
  const strikes = legs.map(leg => leg.strike);
  const levels = [spot, ...strikes, ...breakEvens];
  const left = Math.max(1, spot - limit, Math.min(...levels) - range);
  const right = Math.min(spot + limit, Math.max(...levels) + range);
  const prices = [...new Set([left, ...levels, right])].sort((a, b) => a - b);
  const high = Math.max(...prices.map(profit));
  const low = Math.min(...prices.map(profit));
  const x = p => (400 * (p - left)) / (right - left);
  const y = amount => 8 + (112 * (high - amount)) / (high - low);
  const zero = y(0);
  const pct = p => p + '%';
  const select = p => setPrice(Math.max(left, Math.min(right, Math.round(p))));
  const inspect = event => {
    const rect = event.currentTarget.getBoundingClientRect();
    select(left + ((event.clientX - rect.left) / rect.width) * (right - left));
  };
  const pnl = profit(price);
  const signed = amount => formatNumber(amount, { signDisplay: 'exceptZero' });
  const axis = amount =>
    formatNumber(amount, {
      notation: Math.abs(amount) >= 10000 ? 'compact' : 'standard',
      maximumFractionDigits: 1
    });
  return (
    <div className='option-payoff'>
      <div className='payoff-head'>
        <b>P&amp;L at expiry</b>
        <span>
          At {formatNumber(price)} cr{' '}
          <b data-trend={Math.sign(pnl)}>{signed(pnl)} cr</b>
        </span>
      </div>
      <div className='payoff-body'>
        <div className='payoff-scale' aria-hidden='true'>
          {[high, 0, low].map(value =>
            value || (zero > 23 && zero < 105) ? (
              <span key={value} style={{ top: pct((y(value) * 100) / 128) }}>
                {axis(value)}
              </span>
            ) : null
          )}
        </div>
        <svg
          viewBox='0 0 400 128'
          preserveAspectRatio='none'
          role='slider'
          tabindex='0'
          aria-label='Profit or loss by price at expiry'
          aria-valuemin={left}
          aria-valuemax={right}
          aria-valuenow={price}
          aria-valuetext={
            formatNumber(price) + ' cr, P&L ' + signed(pnl) + ' cr'
          }
          onpointerdown={inspect}
          onpointermove={event => {
            if (event.pointerType === 'mouse' || event.buttons) inspect(event);
          }}
          onpointerleave={event => {
            if (event.pointerType === 'mouse') setPrice(spot);
          }}
          onkeydown={event => {
            const next = {
              ArrowLeft: price - 1,
              ArrowDown: price - 1,
              ArrowRight: price + 1,
              ArrowUp: price + 1,
              Home: left,
              End: right,
              Escape: spot
            }[event.key];
            if (typeof next !== 'number') return;
            event.preventDefault();
            select(next);
          }}
        >
          {[8, zero, 120].map(line => (
            <line
              key={line}
              x1='0'
              x2='400'
              y1={line}
              y2={line}
              stroke={line === zero ? '#8191a9' : '#d9e2ed'}
              stroke-dasharray={line === zero ? 'none' : '4 4'}
            />
          ))}
          <line
            x1={x(spot)}
            x2={x(spot)}
            y1='1'
            y2='127'
            stroke='#536887'
            stroke-dasharray='3 3'
          />
          {prices.slice(1).map((p, i) => {
            const from = prices[i];
            const a = x(from);
            const b = x(p);
            const u = y(profit(from));
            const v = y(profit(p));
            const color = profit(from) + profit(p) >= 0 ? '#078058' : '#ce4242';
            return (
              <g key={p}>
                <polygon
                  points={`${a},${zero} ${a},${u} ${b},${v} ${b},${zero}`}
                  fill={color}
                  fill-opacity='.13'
                />
                <line
                  x1={a}
                  x2={b}
                  y1={u}
                  y2={v}
                  stroke={color}
                  stroke-width='2.5'
                  stroke-linecap='round'
                />
              </g>
            );
          })}
          {breakEvens.map(p => (
            <circle
              key={p}
              cx={x(p)}
              cy={zero}
              r='3.5'
              fill='white'
              stroke='#223553'
              stroke-width='1.7'
            />
          ))}
          {price !== spot && (
            <line
              x1={x(price)}
              x2={x(price)}
              y1='1'
              y2='127'
              stroke='#142b50'
            />
          )}
          <circle
            cx={x(price)}
            cy={y(pnl)}
            r='5'
            fill='#142b50'
            stroke='white'
            stroke-width='2'
          />
        </svg>
        <div className='payoff-axis'>
          <span>{formatNumber(left)}</span>
          <span>{fund ? 'ETF' : 'Stock'} price (cr)</span>
          <span>{formatNumber(right)}</span>
        </div>
      </div>
    </div>
  );
};

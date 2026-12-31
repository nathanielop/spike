export default ({ candles, selected, onSelect, label }) => {
  if (!candles.length) return <span className='no-prices'>—</span>;
  const compact = !onSelect;
  const width = compact ? 120 : 400;
  const height = compact ? 40 : 150;
  const bottom = height - (compact ? 3 : 12);
  const right = width - (compact ? 0 : 46);
  const step = right / candles.length;
  const body = Math.min(compact ? 7 : 22, step * 0.62);
  const low = Math.min(...candles.map(c => c.low));
  const high = Math.max(...candles.map(c => c.high));
  const middle = Math.round((low + high) / 2);
  const y = price =>
    high === low
      ? height / 2
      : bottom - ((price - low) * (2 * bottom - height)) / (high - low);
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      class='price-chart'
      role={compact ? 'img' : 'slider'}
      aria-label={compact ? 'Recent daily prices' : 'Inspect candle'}
      tabindex={compact ? undefined : 0}
      aria-valuemin={compact ? undefined : 1}
      aria-valuemax={compact ? undefined : candles.length}
      aria-valuenow={compact ? undefined : selected + 1}
      aria-valuetext={label}
      onpointermove={event => {
        if (compact || event.pointerType === 'mouse' || !event.buttons) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        const x = ((event.clientX - bounds.left) * width) / bounds.width;
        onSelect(
          Math.max(0, Math.min(candles.length - 1, Math.floor(x / step)))
        );
      }}
      onkeydown={event => {
        if (compact) return;
        const next = {
          ArrowLeft: selected - 1,
          ArrowDown: selected - 1,
          ArrowRight: selected + 1,
          ArrowUp: selected + 1,
          Home: 0,
          End: candles.length - 1
        }[event.key];
        if (typeof next !== 'number') return;
        event.preventDefault();
        onSelect(Math.max(0, Math.min(candles.length - 1, next)));
      }}
    >
      {!compact &&
        [high, middle, low]
          .filter((v, i, a) => a.indexOf(v) === i)
          .map(value => (
            <g key={value}>
              <line
                x1='0'
                y1={y(value)}
                x2={right}
                y2={y(value)}
                stroke='#d8e1ec'
                stroke-dasharray='3 4'
              />
              <text
                x={width - 2}
                y={y(value) + 4}
                text-anchor='end'
                fill='#52617c'
                font-size='13'
              >
                {value}
              </text>
            </g>
          ))}
      {candles.map(({ open, high, low, close }, i) => {
        const x = step * (i + 0.5);
        const size = Math.max(2, Math.abs(y(open) - y(close)));
        return (
          <g key={i} data-trend={Math.sign(close - open)}>
            <line
              x1={x}
              x2={x}
              y1={y(high)}
              y2={y(low)}
              stroke='currentColor'
              stroke-width={compact ? 1.2 : 1.8}
            />
            <rect
              x={x - body / 2}
              y={(y(open) + y(close) - size) / 2}
              width={body}
              height={size}
              rx={compact ? 0.5 : 1.5}
              fill='currentColor'
            />
            {!compact && (
              <rect
                x={x - step / 2}
                y='0'
                width={step}
                height={height}
                fill={i === selected ? '#2356bf12' : 'transparent'}
                onpointerenter={e => {
                  if (e.pointerType === 'mouse') onSelect(i);
                }}
                onclick={() => onSelect(i)}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
};

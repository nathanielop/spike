export default ({ history, label, expanded = false }) => {
  if (!history.length) return <span className='index-empty'>No history</span>;
  const values = [history[0].open, ...history.map(row => row.close)];
  const low = Math.min(...values);
  const high = Math.max(...values);
  const y = value =>
    high === low ? 32 : 57 - (50 * (value - low)) / (high - low);
  const points = values
    .map((value, i) => `${(240 * i) / (values.length - 1)},${y(value)}`)
    .join(' ');
  const trend = Math.sign(values.at(-1) - values[0]);
  const id = 'line-' + label + (expanded ? '-large' : '');
  return (
    <svg
      class='index-chart'
      viewBox='0 0 240 64'
      preserveAspectRatio='none'
      data-trend={trend}
      aria-hidden='true'
    >
      <defs>
        <linearGradient id={id} x1='0' x2='0' y1='0' y2='1'>
          <stop offset='0' stop-color='currentColor' stop-opacity='.22' />
          <stop offset='1' stop-color='currentColor' stop-opacity='.015' />
        </linearGradient>
      </defs>
      <line
        x1='0'
        x2='240'
        y1={y(values[0])}
        y2={y(values[0])}
        stroke='#acb8cd'
        stroke-dasharray='3 4'
        vector-effect='non-scaling-stroke'
      />
      <polygon points={`0,64 ${points} 240,64`} fill={`url(#${id})`} />
      <polyline
        points={points}
        fill='none'
        stroke='currentColor'
        stroke-width={expanded ? 2.5 : 1.8}
        stroke-linejoin='round'
        vector-effect='non-scaling-stroke'
      />
    </svg>
  );
};

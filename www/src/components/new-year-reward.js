import { useEffect, useRef } from 'endr';
import { DateTime } from 'luxon';

import notifications from '#src/constants/notifications.js';
import pave from '#src/constants/pave.js';
import formatNumber from '#src/functions/format-number.js';
import useAsync from '#src/hooks/use-async.js';

const Firework = ({ x, y, size, color }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`} fill={color}>
    {Array.from({ length: 16 }, (_, i) => (
      <g key={i} transform={`rotate(${i * 22.5})`}>
        <path d={i % 2 ? 'M0 -10L1.6 -26H-1.6Z' : 'M0 -17L2 -40H-2Z'} />
        <circle cy={i % 2 ? -34 : -48} r='1.8' />
      </g>
    ))}
  </g>
);

export default ({ reward, onClose, refresh }) => {
  const dialog = useRef();
  const { execute, error, isLoading } = useAsync(async () => {
    try {
      const { claimNewYearReward: amount } = await pave.execute({
        query: { claimNewYearReward: { $: { drop: reward.drop } } }
      });
      notifications.add({
        type: 'success',
        children: `${formatNumber(amount)} New Year credits added to your balance.`
      });
    } finally {
      await refresh();
    }
  });
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  const deadline = DateTime.fromISO(reward.expiresAt).setZone(
    'America/Chicago'
  );
  return (
    <dialog
      ref={dialog}
      className='new-year-reward'
      aria-labelledby='new-year-title'
      aria-describedby='new-year-value new-year-deadline'
      oncancel={event => {
        event.preventDefault();
        if (!isLoading) onClose();
      }}
    >
      <button
        className='absolute right-1 top-1 w-11 h-11 text-2xl'
        aria-label='Close New Year reward'
        disabled={isLoading}
        onclick={onClose}
      >
        ×
      </button>
      <svg viewBox='0 0 320 126' aria-hidden='true'>
        <Firework x={52} y={69} size={0.93} color='#8dbaff' />
        <Firework x={250} y={46} size={0.79} color='#c2fc43' />
        <Firework x={288} y={96} size={0.45} color='#ffc763' />
        <path
          fill='#ffc763'
          d='M112 8l3 9 8 2-8 3-3 9-3-9-8-3 8-2zM216 84l4 11 10 3-10 3-4 12-4-12-10-3 10-3z'
        />
        <image href='/ball.svg' x='87' y='29' width='116' height='86' />
      </svg>
      <h2 id='new-year-title' className='display'>
        Happy New Year
      </h2>
      {reward.drop === 'market' && (
        <div className='mt-2 font-bold uppercase tracking-widest text-sm'>
          Market bonus
        </div>
      )}
      <p id='new-year-value'>
        <b>{formatNumber(reward.amount)}</b> credits
      </p>
      <button className='primary w-full' disabled={isLoading} onclick={execute}>
        {isLoading ? 'Claiming…' : 'Claim'}
      </button>
      {error && (
        <p role='alert' className='mt-3 text-sm'>
          {error.message}
        </p>
      )}
      <p id='new-year-deadline'>
        Claim by{' '}
        <time dateTime={reward.expiresAt}>
          {deadline.toFormat("MMM d 'at' h:mm a")} CT
        </time>
      </p>
    </dialog>
  );
};

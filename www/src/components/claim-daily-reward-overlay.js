import clsx from 'clsx';
import { useEffect, useRef, useState } from 'endr';

import notificationsApi from '#src/constants/notifications.js';
import pave from '#src/constants/pave.js';
import formatNumberWithUnit from '#src/functions/format-number-with-unit.js';
import useAsync from '#src/hooks/use-async.js';
import useNotification from '#src/hooks/use-notification.js';

const slices = [35, 65, 90, 125, 250, 500, 1_000, 2_500];

export default ({ onClose, onClaimed }) => {
  const wheelRef = useRef();
  const [result, setResult] = useState();

  const {
    execute: claim,
    error: claimError,
    isLoading: claimIsLoading
  } = useAsync(async () => {
    const { claimDailyReward: reward } = await pave.execute({
      query: { claimDailyReward: {} }
    });
    setResult(reward);
  });
  useNotification(claimError);

  useEffect(() => {
    if (!result) return;

    const index = slices.indexOf(result);
    const duration = globalThis.matchMedia('(prefers-reduced-motion: reduce)')
      .matches
      ? 0
      : 3200;
    const degrees =
      3690 - ((index + (Math.random() - 0.5) * 0.9) * 360) / slices.length;

    wheelRef.current.animate([{ transform: `rotate(${degrees}deg)` }], {
      duration,
      direction: 'normal',
      easing: `cubic-bezier(.41,.88,.49,${Math.round((0.95 + Math.random() / 10) * 100) / 100})`,
      fill: 'forwards',
      iterations: 1
    });

    const timer = globalThis.setTimeout(() => {
      onClaimed();
      onClose();
      notificationsApi.add({
        type: 'success',
        children: `You have won ${formatNumberWithUnit(result)} credits from your daily reward.`
      });
    }, duration + 1000);
    return () => globalThis.clearTimeout(timer);
  }, [result, onClose, onClaimed]);

  return (
    <div className='fixed inset-0 p-4 flex items-center justify-center bg-[#101a30]/75 z-50 animate-slideInUp'>
      <div className='relative panel p-5 max-w-full flex flex-col gap-5'>
        <button
          onclick={onClose}
          aria-label='Close daily reward'
          disabled={claimIsLoading || !!result}
          className='absolute leading-none top-2 right-2 text-3xl'
        >
          &times;
        </button>
        <h2 className='display text-3xl'>Daily reward</h2>
        <div className='relative'>
          <div
            ref={wheelRef}
            className={clsx(
              'aspect-square w-[min(18rem,74vw)] grid rounded-full overflow-hidden bg-gray-50',
              claimIsLoading && 'pointer-events-none'
            )}
            style={{
              placeContent: 'center start',
              containerType: 'inline-size'
            }}
          >
            {slices.map((reward, i) => (
              <div
                key={i}
                className='p-2 font-semibold'
                style={{
                  gridArea: '1 / -1',
                  alignContent: 'center',
                  fontSize: '5cqi',
                  width: '50cqi',
                  transformOrigin: 'right',
                  rotate: `calc(360deg / ${slices.length} * ${i})`,
                  background: ['#c2fc43', '#193378', '#e8efff', '#345ada'][
                    i % 4
                  ],
                  color: i % 2 ? 'white' : '#101a30',
                  height: `calc((2 * pi * 50cqi) / ${slices.length})`,
                  clipPath: 'polygon(0% -2%, 100% 50%, 0% 102%)'
                }}
              >
                {formatNumberWithUnit(reward)}
              </div>
            ))}
          </div>
          <button
            className='absolute w-16 cursor-pointer flex items-center justify-center font-bold h-16 rounded-full bg-white border-4 border-gray-50'
            disabled={claimIsLoading || !!result}
            onclick={claim}
            style={{
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)'
            }}
          >
            Spin
          </button>
          <div
            className='w-4 h-4 absolute -top-1 bg-[#101a30]'
            style={{
              left: '50%',
              transform: 'translate(-50%)',
              clipPath: 'polygon(50% 100%, 100% 0, 0 0)'
            }}
          />
        </div>
      </div>
    </div>
  );
};

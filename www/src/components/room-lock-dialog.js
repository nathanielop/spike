import { useEffect, useRef, useState } from 'endr';

import Input from '#src/components/input.js';
import setRoomLock from '#src/functions/set-room-lock.js';
import useAsync from '#src/hooks/use-async.js';
import useRootContext from '#src/hooks/use-root-context.js';

export default ({ close }) => {
  const { isRoomLocked } = useRootContext();
  const dialog = useRef();
  const [passcode, setPasscode] = useState('');
  const [repeat, setRepeat] = useState('');
  const [lockOnReturn, setLockOnReturn] = useState(true);
  const { execute, error, isLoading } = useAsync(async () => {
    if (!isRoomLocked && repeat !== passcode) {
      throw new Error('The two passcodes must match.');
    }
    await setRoomLock({ unlock: isRoomLocked, passcode, lockOnReturn });
  });
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  const input = (label, value, setValue) => (
    <label className='block text-sm font-bold'>
      {label}
      <Input
        type='password'
        inputmode='numeric'
        autocomplete='off'
        pattern='[0-9]{6}'
        required
        maxlength={6}
        className='w-full mt-1 text-xl tracking-widest'
        value={value}
        oninput={e => setValue(e.target.value.replace(/\D/g, ''))}
      />
    </label>
  );
  return (
    <dialog
      className='panel m-auto w-[min(92vw,24rem)] text-[#101a30] backdrop:bg-[#101a30]/75'
      aria-labelledby='room-lock-title'
      ref={dialog}
      oncancel={event => {
        event.preventDefault();
        if (!isLoading) close();
      }}
    >
      <form
        className='space-y-4 p-5 text-left'
        autocomplete='off'
        onsubmit={e => {
          e.preventDefault();
          if (!isLoading) execute();
        }}
      >
        <h2 id='room-lock-title' className='display text-3xl'>
          {isRoomLocked ? 'Unlock tablet' : 'Lock to match room'}
        </h2>
        <p className='muted'>
          {isRoomLocked
            ? 'Enter your passcode to return to the profile.'
            : 'Anyone can start, score or cancel matches. Choose a passcode to protect the profile and hide account navigation on this tablet.'}
        </p>
        {input('Six-digit passcode', passcode, setPasscode)}
        {!isRoomLocked && input('Confirm passcode', repeat, setRepeat)}
        {isRoomLocked && (
          <label className='flex gap-3 items-center text-sm'>
            <input
              type='checkbox'
              className='w-5 h-5 shrink-0'
              checked={lockOnReturn}
              onchange={e => setLockOnReturn(e.target.checked)}
            />
            Lock again when I return to the match room
          </label>
        )}
        {error && (
          <p role='alert' className='text-red-700 text-sm'>
            {error.message}
          </p>
        )}
        <div className='flex gap-3'>
          <button
            type='button'
            className='secondary'
            disabled={isLoading}
            onclick={close}
          >
            Cancel
          </button>
          <button type='submit' className='primary flex-1' disabled={isLoading}>
            {isLoading
              ? 'Please wait…'
              : isRoomLocked
                ? 'Unlock profile'
                : 'Lock tablet'}
          </button>
        </div>
      </form>
    </dialog>
  );
};

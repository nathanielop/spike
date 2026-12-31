import { useEffect } from 'endr';

import CircleAlert from '#src/components/icons/circle-alert.js';
import CircleCheck from '#src/components/icons/circle-check.js';
import CircleHelp from '#src/components/icons/circle-help.js';
import notificationsApi from '#src/constants/notifications.js';

export default ({ notification: { id, message, type, duration } }) => {
  useEffect(() => {
    const timer = globalThis.setTimeout(
      () => notificationsApi.remove({ id }),
      duration * 1000
    );
    return () => globalThis.clearTimeout(timer);
  }, [id, duration]);

  const Icon =
    type === 'error' ? CircleAlert : type === 'info' ? CircleHelp : CircleCheck;
  return (
    <div
      className='notification'
      data-type={type}
      role={type === 'error' ? 'alert' : 'status'}
    >
      <Icon className='w-5 h-5' />
      <div>{message}</div>
      <button
        aria-label='Dismiss notification'
        onclick={() => notificationsApi.remove({ id })}
      >
        ×
      </button>
      <span aria-hidden='true' style={{ animationDuration: `${duration}s` }} />
    </div>
  );
};

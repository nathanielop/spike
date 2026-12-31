import notifications from '#src/constants/notifications.js';
import pave from '#src/constants/pave.js';
import useAsync from '#src/hooks/use-async.js';

export default (onUpdate, onClose) =>
  useAsync(async ({ query, message }) => {
    try {
      const result = await pave.executeUncached({ query });
      if (!result) throw new Error('Sign in again to continue.');
    } finally {
      onUpdate();
    }
    notifications.add({ type: 'success', children: message });
    onClose();
  });

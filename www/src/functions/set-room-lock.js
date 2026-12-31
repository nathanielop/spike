import disk from '#src/constants/disk.js';
import pave from '#src/constants/pave.js';

export default async ({ unlock = false, passcode, lockOnReturn } = {}) => {
  const action = unlock ? 'unlockMatchRoom' : 'lockMatchRoom';
  const result = await pave.executeUncached({
    query: { [action]: { $: { passcode, ...(unlock && { lockOnReturn }) } } }
  });
  if (!result?.[action]) throw new Error('Sign in again to continue.');
  if (unlock) disk.set('grantKey', result.unlockMatchRoom);
  const target = unlock ? '/profile' : '/';
  disk.set('roomLockChanged', { target, time: Date.now() });
  globalThis.location.replace(target);
};

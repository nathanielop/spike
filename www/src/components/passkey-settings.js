import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { useState } from 'endr';

import PasskeyIcon from '#src/components/icons/passkey.js';
import Input from '#src/components/input.js';
import Notice from '#src/components/notice.js';
import pave from '#src/constants/pave.js';
import passkey from '#src/functions/passkey.js';
import useAsync from '#src/hooks/use-async.js';
import usePave from '#src/hooks/use-pave.js';

export default () => {
  const [name, setName] = useState('');
  const {
    data,
    execute: refresh,
    error,
    isLoading
  } = usePave({
    query: { passkeys: { id: {}, name: {}, createdAt: {}, lastUsedAt: {} } }
  });
  const action = useAsync(async key => {
    if (key) {
      if (!globalThis.confirm(`Remove “${key.name}” from this account?`)) {
        return;
      }
      await pave.execute({ query: { deletePasskey: { $: { id: key.id } } } });
    } else {
      await passkey({ name: name.trim() || 'My passkey' });
      setName('');
    }
    await refresh();
  });
  const busy = isLoading || action.isLoading;
  return (
    <section className='panel p-5 space-y-4'>
      <h2 className='flex items-center gap-2 text-xl font-bold'>
        <PasskeyIcon />
        Passkeys
      </h2>
      <p className='muted'>
        Sign in with your fingerprint, face, or device PIN. You can still use
        your password.
      </p>
      {(error || action.error) && <Notice>{error || action.error}</Notice>}
      {data?.passkeys.map(key => (
        <div
          key={key.id}
          className='flex gap-3 justify-between items-center border-t pt-3'
        >
          <div className='min-w-0'>
            <strong className='block truncate'>{key.name}</strong>
            <div className='muted'>
              {key.lastUsedAt ? 'Last used' : 'Added'}{' '}
              {new Date(key.lastUsedAt || key.createdAt).toLocaleDateString()}
            </div>
          </div>
          <button
            className='text-red-700 text-sm font-bold'
            disabled={busy}
            onclick={() => action.execute(key)}
          >
            Remove
          </button>
        </div>
      ))}
      {browserSupportsWebAuthn() && globalThis.isSecureContext ? (
        <form
          className='flex flex-wrap gap-2'
          onsubmit={event => {
            event.preventDefault();
            action.execute();
          }}
        >
          <Input
            className='min-w-0 grow'
            value={name}
            maxlength='50'
            aria-label='Passkey name'
            placeholder='Passkey name (optional)'
            oninput={event => setName(event.target.value)}
          />
          <button className='primary' disabled={busy}>
            Add passkey
          </button>
        </form>
      ) : (
        <p className='muted'>
          Use a passkey-compatible browser over HTTPS to add a passkey.
        </p>
      )}
    </section>
  );
};

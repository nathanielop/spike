import { useState } from 'endr';

import Input from '#src/components/input.js';
import Notice from '#src/components/notice.js';
import pave from '#src/constants/pave.js';
import useAsync from '#src/hooks/use-async.js';
import usePave from '#src/hooks/use-pave.js';

export default () => {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [editing, setEditing] = useState(false);
  const {
    data,
    error,
    execute: refresh,
    isLoading
  } = usePave({
    query: { slackAccount: { enabled: {}, emailAddress: {} } }
  });
  const { enabled, emailAddress } = data?.slackAccount ?? {};
  const action = useAsync(async remove => {
    await pave.executeUncached({
      query: {
        updateSlackEmail: {
          $: remove
            ? { emailAddress: '' }
            : { emailAddress: email.trim(), code: code.trim() }
        }
      }
    });
    setEmail('');
    setCode('');
    setEditing(false);
    await refresh();
  });
  const busy = isLoading || action.isLoading;
  if (!enabled && !emailAddress && !error) return null;
  return (
    <section className='panel p-5 space-y-4'>
      <h2 className='text-xl font-bold'>Slack quick games</h2>
      <p className='muted'>
        Link your Slack email if it differs from your JTSpike sign-in email.
        This only affects quick games.
      </p>
      {(error || action.error) && <Notice>{error || action.error}</Notice>}
      {error && (
        <button className='secondary' onclick={refresh}>
          Retry
        </button>
      )}
      {emailAddress && !editing && (
        <div className='flex flex-wrap items-center gap-3'>
          <strong className='min-w-0 break-all grow'>{emailAddress}</strong>
          {enabled && (
            <button
              className='secondary'
              disabled={busy}
              onclick={() => setEditing(true)}
            >
              Change
            </button>
          )}
          <button
            className='text-red-700 text-sm font-bold'
            disabled={busy}
            onclick={() => action.execute(true)}
          >
            Unlink
          </button>
        </div>
      )}
      {enabled && (!emailAddress || editing) && (
        <form
          className='space-y-3'
          onsubmit={event => {
            event.preventDefault();
            action.execute(false);
          }}
        >
          <p className='muted'>
            Run <strong>/qg link</strong> in Slack for a private code. It
            expires in 10 minutes.
          </p>
          <div className='grid gap-3 sm:grid-cols-2'>
            <label className='text-sm font-bold'>
              Slack email address
              <Input
                className='w-full mt-1'
                type='email'
                required
                autocomplete='off'
                placeholder='you@example.com'
                value={email}
                oninput={event => setEmail(event.target.value)}
              />
            </label>
            <label className='text-sm font-bold'>
              Verification code
              <Input
                className='w-full mt-1'
                required
                autocomplete='one-time-code'
                spellcheck='false'
                placeholder='Code from Slack'
                value={code}
                oninput={event => setCode(event.target.value)}
              />
            </label>
          </div>
          <div className='flex flex-wrap gap-2'>
            <button className='primary' disabled={busy}>
              Link Slack email
            </button>
            {editing && (
              <button
                type='button'
                className='secondary'
                disabled={busy}
                onclick={() => {
                  setEmail('');
                  setCode('');
                  setEditing(false);
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}
    </section>
  );
};

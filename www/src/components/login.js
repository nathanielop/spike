import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { useState } from 'endr';

import Brand from '#src/components/brand.js';
import PasskeyIcon from '#src/components/icons/passkey.js';
import Input from '#src/components/input.js';
import disk from '#src/constants/disk.js';
import pave from '#src/constants/pave.js';
import passkey from '#src/functions/passkey.js';
import useAsync from '#src/hooks/use-async.js';
import useRootContext from '#src/hooks/use-root-context.js';

export default ({ onLogin }) => {
  const {
    location: { pathname }
  } = useRootContext();
  const [details, setDetails] = useState({});
  const isLogin = pathname !== '/register';
  const canUsePasskeys =
    browserSupportsWebAuthn() && globalThis.isSecureContext;
  const { execute, error, isLoading } = useAsync(async method => {
    let secret;
    if (method !== 'password') {
      secret = await passkey({ legacy: method === 'legacy' });
    } else {
      const { emailAddress, password, name, passwordConfirmation } = details;
      if (!isLogin) {
        if (password !== passwordConfirmation) {
          throw new Error('Passwords do not match');
        }
        await pave.execute({
          query: { createPlayer: { $: { emailAddress, password, name } } }
        });
      }
      const { createGrant } = await pave.execute({
        query: {
          createGrant: {
            $: { emailAddress, password },
            createdGrant: { id: {}, secret: {} }
          }
        }
      });
      secret = createGrant.createdGrant.secret;
    }
    disk.set('grantKey', secret);
    await onLogin();
  });

  const field = (key, label, type, autocomplete, placeholder) => (
    <label>
      {label}
      <Input
        required
        type={type}
        autocomplete={autocomplete}
        name={key}
        placeholder={placeholder}
        value={details[key] ?? ''}
        minlength={type === 'password' ? 8 : undefined}
        oninput={event => setDetails({ ...details, [key]: event.target.value })}
      />
    </label>
  );
  return (
    <main className='auth'>
      <div className='poster'>
        <Brand />
        <img className='court-art' src='/court.svg' alt='' />
      </div>
      <div className='auth-body'>
        <form
          className='auth-form'
          onsubmit={event => {
            event.preventDefault();
            execute('password');
          }}
        >
          <h1>{isLogin ? 'Sign in' : 'Create account'}</h1>
          {isLogin && canUsePasskeys && (
            <>
              <button
                className='secondary'
                type='button'
                disabled={isLoading}
                onclick={() => execute('passkey')}
              >
                <PasskeyIcon />
                Sign in with a passkey
              </button>
              {['https://jtspike.com', 'https://www.jtspike.com'].includes(
                globalThis.location.origin
              ) && (
                <button
                  className='subtle'
                  type='button'
                  disabled={isLoading}
                  onclick={() => execute('legacy')}
                >
                  Use an older www.jtspike.com passkey
                </button>
              )}
              <div className='divider'>or use email</div>
            </>
          )}
          {!isLogin && field('name', 'Name', 'text', 'name', 'Your name')}
          {field(
            'emailAddress',
            'Email address',
            'email',
            'username',
            'you@example.com'
          )}
          {field(
            'password',
            'Password',
            'password',
            isLogin ? 'current-password' : 'new-password',
            isLogin ? 'Enter your password' : 'At least 8 characters'
          )}
          {!isLogin &&
            field(
              'passwordConfirmation',
              'Confirm password',
              'password',
              'new-password',
              'Repeat your password'
            )}
          {error && (
            <p role='alert' className='text-sm text-red-700'>
              {error.message}
            </p>
          )}
          <button type='submit' className='primary' disabled={isLoading}>
            {isLoading
              ? 'Please wait…'
              : isLogin
                ? 'Sign in'
                : 'Create account'}
          </button>
          <div className='muted text-center'>
            {isLogin ? 'New to JTSpike?' : 'Already have an account?'}{' '}
            <a href={isLogin ? '/register' : '/login'}>
              {isLogin ? 'Create account' : 'Sign in'}
            </a>
          </div>
        </form>
      </div>
    </main>
  );
};

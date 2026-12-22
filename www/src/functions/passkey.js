import {
  startAuthentication,
  startRegistration
} from '@simplewebauthn/browser';

import pave from '#src/constants/pave.js';

export default async ({ name, legacy = false } = {}) => {
  const register = !!name;
  const { passkeyOptions: optionsJSON } = await pave.execute({
    query: { passkeyOptions: { $: { register } } }
  });
  const start = register ? startRegistration : startAuthentication;
  const response = await start({
    optionsJSON:
      !register && legacy
        ? { ...optionsJSON, rpId: 'www.jtspike.com' }
        : optionsJSON
  }).catch(error => {
    if (legacy && error.name === 'SecurityError') {
      throw new Error(
        'Open www.jtspike.com to use this older passkey, or sign in with your password and add a new one.'
      );
    }
    if (error.name === 'InvalidStateError') {
      throw new Error('This device already has a passkey for your account.');
    }
    if (error.name === 'NotAllowedError') {
      throw new Error('Passkey request canceled or timed out.');
    }
    throw error;
  });
  const args = { challenge: optionsJSON.challenge, response };
  if (register) {
    await pave.execute({
      query: { registerPasskey: { $: { ...args, name } } }
    });
    return;
  }
  const { signInWithPasskey } = await pave.execute({
    query: {
      signInWithPasskey: { $: args, createdGrant: { id: {}, secret: {} } }
    }
  });
  return signInWithPasskey.createdGrant.secret;
};

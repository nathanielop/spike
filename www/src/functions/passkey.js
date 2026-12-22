import {
  startAuthentication,
  startRegistration
} from '@simplewebauthn/browser';

import pave from '#src/constants/pave.js';

export default async name => {
  const register = !!name;
  const { passkeyOptions: optionsJSON } = await pave.execute({
    query: { passkeyOptions: { $: { register } } }
  });
  const start = register ? startRegistration : startAuthentication;
  const response = await start({ optionsJSON }).catch(error => {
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

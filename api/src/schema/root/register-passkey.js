import { verifyRegistrationResponse } from '@simplewebauthn/server';

import PublicError from '#src/constants/public-error.js';
import consumeChallenge from '#src/functions/consume-challenge.js';
import createId from '#src/functions/create-id.js';
import passkeyOrigin from '#src/functions/passkey-origin.js';

export default {
  type: 'root',
  input: {
    object: {
      name: { type: 'string', typeInput: { minLength: 1, maxLength: 50 } },
      challenge: 'string',
      response: {}
    }
  },
  resolve: async ({
    context: { load, grant, player },
    input: { name, challenge, response }
  }) => {
    if (!grant || !player) throw new PublicError('Sign in to add a passkey.');
    await consumeChallenge(load, challenge, grant.id);
    const result = await verifyRegistrationResponse({
      response,
      expectedChallenge: challenge,
      ...passkeyOrigin(),
      requireUserVerification: true
    }).catch(() => null);
    if (!result?.verified) {
      throw new PublicError('Could not verify this passkey.');
    }
    const { credential } = result.registrationInfo;
    const added = await load
      .tx('passkeys')
      .insert({
        id: createId(),
        playerId: player.id,
        name,
        credentialId: credential.id,
        publicKey: globalThis.Buffer.from(credential.publicKey),
        counter: credential.counter,
        createdAt: new Date()
      })
      .onConflict('credentialId')
      .ignore()
      .returning('id');
    if (!added.length) {
      throw new PublicError('This passkey is already registered.');
    }
  }
};

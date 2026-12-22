import { verifyAuthenticationResponse } from '@simplewebauthn/server';

import PublicError from '#src/constants/public-error.js';
import consumeChallenge from '#src/functions/consume-challenge.js';
import issueGrant from '#src/functions/issue-grant.js';
import passkeyOrigin from '#src/functions/passkey-origin.js';

export default {
  type: 'root',
  input: { object: { challenge: 'string', response: {} } },
  resolve: async ({ context, input: { challenge, response } }) => {
    const { load } = context;
    await consumeChallenge(load, challenge, null);
    const invalid = new PublicError(
      'Passkey sign-in failed. Try again or use your password.'
    );
    if (typeof response?.id !== 'string') throw invalid;
    const playerId = await load.tx.transaction(async tx => {
      const key = await tx('passkeys')
        .where({ credentialId: response.id })
        .forUpdate()
        .first();
      if (!key) throw invalid;
      const result = await verifyAuthenticationResponse({
        response,
        expectedChallenge: challenge,
        ...passkeyOrigin({ authenticate: true }),
        requireUserVerification: true,
        credential: {
          id: key.credentialId,
          publicKey: new Uint8Array(key.publicKey),
          counter: Number(key.counter)
        }
      }).catch(() => null);
      if (!result?.verified) throw invalid;
      await tx('passkeys').where({ id: key.id }).update({
        counter: result.authenticationInfo.newCounter,
        lastUsedAt: new Date()
      });
      return key.playerId;
    });
    return issueGrant(context, playerId);
  }
};

import {
  generateAuthenticationOptions,
  generateRegistrationOptions
} from '@simplewebauthn/server';

import PublicError from '#src/constants/public-error.js';
import passkeyOrigin from '#src/functions/passkey-origin.js';

export default {
  type: {},
  input: { object: { register: 'boolean' } },
  resolve: async ({
    context: { player, grant, load },
    input: { register }
  }) => {
    if (register && (!grant || !player)) {
      throw new PublicError('Sign in to add a passkey.');
    }
    const { expectedRPID: rpID } = passkeyOrigin();
    const options = register
      ? await generateRegistrationOptions({
          rpName: 'JTSpike',
          rpID,
          userID: new globalThis.TextEncoder().encode(player.id),
          userName: player.emailAddress,
          userDisplayName: player.name,
          authenticatorSelection: {
            residentKey: 'required',
            userVerification: 'required'
          },
          excludeCredentials: await load
            .tx('passkeys')
            .select('credentialId as id')
            .where({ playerId: player.id })
        })
      : await generateAuthenticationOptions({
          rpID,
          userVerification: 'required'
        });

    await load
      .tx('passkeyChallenges')
      .where('expiresAt', '<=', new Date())
      .delete();
    await load.tx('passkeyChallenges').insert({
      challenge: options.challenge,
      grantId: register ? grant.id : null,
      expiresAt: new Date(Date.now() + 300000)
    });
    return options;
  }
};

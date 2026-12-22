import PublicError from '#src/constants/public-error.js';

export default async (load, challenge, grantId) => {
  const count = await load
    .tx('passkeyChallenges')
    .where({ challenge, grantId })
    .where('expiresAt', '>', new Date())
    .delete();
  if (!count) {
    throw new PublicError('This passkey request expired. Please try again.');
  }
};

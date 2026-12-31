import crypto from 'node:crypto';

export default {
  input: {
    object: {
      size: {
        type: 'integer',
        typeInput: { min: 80, max: 2048 },
        defaultValue: 80
      }
    },
    defaultValue: {}
  },
  type: { nullable: 'url' },
  resolve: async ({ input: { size }, object, context: { load } }) => {
    const player = object.emailAddress
      ? object
      : await load('players', object.id);
    const trimmedEmail = player.emailAddress.trim().toLowerCase();
    const hash = crypto.createHash('sha256').update(trimmedEmail).digest('hex');
    return `https://www.gravatar.com/avatar/${hash}?s=${size}&d=blank`;
  }
};

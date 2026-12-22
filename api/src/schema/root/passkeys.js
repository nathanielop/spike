import PublicError from '#src/constants/public-error.js';

export default {
  type: {
    arrayOf: {
      object: {
        id: 'id',
        name: 'string',
        createdAt: 'datetime',
        lastUsedAt: { nullable: 'datetime' }
      }
    }
  },
  resolve: async ({ context: { load, player } }) => {
    if (!player) throw new PublicError('Sign in to view passkeys.');
    return load
      .tx('passkeys')
      .select('id', 'name', 'createdAt', 'lastUsedAt')
      .where({ playerId: player.id })
      .orderBy('createdAt');
  }
};

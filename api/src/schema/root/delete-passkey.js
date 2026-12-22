import PublicError from '#src/constants/public-error.js';

export default {
  type: 'root',
  input: { object: { id: 'id' } },
  resolve: async ({ context: { load, player }, input: { id } }) => {
    if (!player) throw new PublicError('Sign in to remove a passkey.');
    await load.tx.transaction(async tx => {
      const { passwordHash } = await tx('players')
        .where({ id: player.id })
        .forUpdate()
        .first();
      const keys = tx('passkeys').where({ playerId: player.id });
      if (!passwordHash && (await keys.clone().select('id')).length <= 1) {
        throw new PublicError('Add another sign-in method first.');
      }
      if (!(await keys.where({ id }).delete())) {
        throw new PublicError('Passkey not found.');
      }
    });
  }
};

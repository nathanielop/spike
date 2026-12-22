export default {
  type: 'boolean',
  resolve: async ({ context: { load }, object: { id } }) => {
    const [exists] = await load.tx
      .first()
      .from('pendingPlayers')
      .where({ playerId: id });
    return !!exists;
  }
};

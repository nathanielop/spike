export default {
  type: 'integer',
  resolve: async ({ context: { load }, object: { id } }) => {
    const [{ total = 0 }] = await load.tx
      .select('sum(amount) as total')
      .from('bets')
      .where({ playerId: id })
      .where(
        'createdAt',
        '>=',
        new Date(Date.now() - 1000 * 60 * 60 * 24 * 30)
      );
    return total;
  }
};

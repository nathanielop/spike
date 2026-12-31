import getPlayerTicker from '#src/functions/get-player-ticker.js';

export default {
  up: async tx => {
    await tx.schema.alterTable('players', table =>
      table.text('ticker').unique()
    );
    const players = await tx('players')
      .select('name', 'id')
      .orderBy(['createdAt', 'id']);
    const used = new Set();
    for (const { name, id } of players) {
      const ticker = getPlayerTicker(name, used);
      used.add(ticker);
      await tx('players').where({ id }).update({ ticker });
    }
  }
};

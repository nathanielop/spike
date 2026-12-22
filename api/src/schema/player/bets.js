export default {
  type: { arrayOf: 'bet' },
  resolve: async ({ context: { load, player }, object: { id } }) => {
    if (player?.id !== id) return [];

    return await load.tx
      .select(
        'bets.*',
        load.tx.raw(`(
        select string_agg(p.name, ' & ' order by p.name)
        from "seriesTeamMembers" m join players p on p.id = m."playerId"
        where m."seriesTeamId" = bets."seriesTeamId"
      ) as "teamName"`)
      )
      .from('bets')
      .where({ playerId: id })
      .orderBy('bets.createdAt', 'desc')
      .limit(10);
  }
};

export default {
  type: { arrayOf: 'bet' },
  resolve: async ({ context: { load, player }, object: { id } }) => {
    if (player?.id !== id) return [];

    return await load.tx
      .select(
        'bets.*',
        load.tx.raw(`(
        select string_agg(team.name, ' vs ' order by team.id)
        from (
          select t.id, string_agg(p.name, ' & ' order by p.name) as name
          from "seriesTeams" t
          join "seriesTeamMembers" m on m."seriesTeamId" = t.id
          join players p on p.id = m."playerId"
          where t.id = bets."seriesTeamId" or (
            not bets."picksWinner" and t."seriesId" = (
              select "seriesId" from "seriesTeams" where id = bets."seriesTeamId"
            )
          )
          group by t.id
        ) team
      ) as "teamName"`)
      )
      .from('bets')
      .where({ playerId: id })
      .orderBy('bets.createdAt', 'desc')
      .limit(10);
  }
};

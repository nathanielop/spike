import teamHistory from '#src/constants/team-history.js';

export default {
  type: {
    arrayOf: {
      object: {
        teamId: 'id',
        wins: 'integer',
        losses: 'integer',
        headToHeadWins: 'integer'
      }
    }
  },
  resolve: async ({ context: { load }, object: { id } }) => {
    const { rows } = await load.tx.raw(
      `${teamHistory}
      select a.id as "teamId",
        count(*) filter (where winner = a.pair)::int as wins,
        count(*) filter (where loser = a.pair)::int as losses,
        count(*) filter (where winner = a.pair and loser = b.pair)::int as "headToHeadWins"
      from lineup a join lineup b on a.id <> b.id
      left join results on a.pair in (winner, loser)
      group by a.id`,
      [id, id]
    );
    return rows;
  }
};

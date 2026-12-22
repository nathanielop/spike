import getPlayerRank from '#src/functions/get-player-rank.js';

const getRecords = async load => {
  const { rows } = await load.tx.raw(`
    with participation as (
      select m."playerId", count(distinct t."seriesId") as "seriesCount"
      from "seriesTeamMembers" m
      join "seriesTeams" t on t.id = m."seriesTeamId"
      group by m."playerId"
    ), results as (
      select m."playerId", s."winningSeriesTeamId" = m."seriesTeamId" as won,
             row_number() over (
               partition by m."playerId"
               order by s."completedAt" desc, s."createdAt" desc, s.id desc
             ) as recent
      from series s
      join "seriesTeamMembers" m
        on m."seriesTeamId" in (s."winningSeriesTeamId", s."losingSeriesTeamId")
      where s."seasonId" = (select id from seasons where "endedAt" is null limit 1)
        and s."completedAt" >= '2024-10-18'
        and s."winningSeriesTeamId" is not null
    )
    select p.id, p.elo, coalesce(a."seriesCount", 0) as "seriesCount",
           count(*) filter (where won) as wins,
           count(*) filter (where not won) as losses,
           coalesce(min(recent) filter (where not won) - 1, count(recent)) as "winStreak",
           coalesce(min(recent) filter (where won) - 1, count(recent)) as "lossStreak"
    from players p
    left join participation a on a."playerId" = p.id
    left join results r on r."playerId" = p.id
    group by p.id, a."seriesCount"
  `);

  return Object.fromEntries(rows.map(row => [row.id, row]));
};

export default {
  type: {
    object: {
      wins: 'integer',
      losses: 'integer',
      winStreak: 'integer',
      lossStreak: 'integer',
      rank: { nullable: 'rank' }
    }
  },
  resolve: async ({ context, object: { id } }) => {
    context.rosterRecords ??= getRecords(context.load);
    const record = (await context.rosterRecords)[id];
    const rank = await getPlayerRank({
      load: context.load,
      playerId: id,
      seriesCount: record.seriesCount,
      elo: record.elo
    });
    return { ...record, rank };
  }
};

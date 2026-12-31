export default `
  with rosters as (
    select "seriesTeamId" as id, array_agg("playerId" order by "playerId") as pair
    from "seriesTeamMembers"
    group by "seriesTeamId"
    having count(*) = 2
  ), lineup as (
    select r.id, r.pair
    from rosters r join "seriesTeams" t on t.id = r.id
    where t."seriesId" = ?
  ), results as (
    select s.id, w.pair as winner, l.pair as loser
    from series s
    join rosters w on w.id = s."winningSeriesTeamId"
    join rosters l on l.id = s."losingSeriesTeamId"
    where s."completedAt" >= '2024-10-18' and s.id <> ?
  )
`;

import teamHistory from '#src/constants/team-history.js';

export default async (tx, seriesId) => {
  const { rows } = await tx.raw(
    `${teamHistory}, history as (
      select g.id, g."completedAt",
        g."winningTeamScore" + g."losingTeamScore" as total,
        (winner in (select pair from lineup))::int +
        (loser in (select pair from lineup))::int as matches
      from results r join games g on g."seriesId" = r.id
      join series s on s.id = r.id
      where g."completedAt" >= '2024-10-18' and s.modifier is null
        and g."winningTeamScore" is not null and g."losingTeamScore" is not null
    ), ranked as (
      select *, row_number() over (
        partition by matches order by "completedAt" desc, id desc
      ) as recent from history
    )
    select total, matches from ranked where recent <= 50
    order by "completedAt" desc, id desc`,
    [seriesId, seriesId]
  );
  for (const [source, minimum] of [
    ['headToHead', 2],
    ['teams', 1],
    ['club', 0]
  ]) {
    const games = rows.filter(game => game.matches >= minimum).slice(0, 50);
    if (games.length < 5) continue;
    const average =
      games.reduce((sum, game) => sum + game.total, 0) / games.length;
    const line = Math.floor(average) + 0.5;
    const over = games.filter(game => game.total > line).length;
    const overOdds = (over + 2) / (games.length + 4);
    return { source, sampleSize: games.length, line, overOdds };
  }
  return { source: 'default', sampleSize: 0, line: 17.5, overOdds: 0.5 };
};

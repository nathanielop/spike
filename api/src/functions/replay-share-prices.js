import getGameRatings from '#src/functions/get-game-ratings.js';

export default async tx => {
  const { rows } = await tx.raw(`
    with rosters as (
      select "seriesTeamId", array_agg("playerId" order by "playerId") as ids
      from "seriesTeamMembers"
      group by "seriesTeamId" having count(*) = 2
    )
    select g.id, g."completedAt", g."winningTeamScore" - g."losingTeamScore" as margin,
           w.ids as winners, l.ids as losers
    from games g
    join series s on s.id = g."seriesId"
    join rosters w on w."seriesTeamId" = g."winningTeamId"
    join rosters l on l."seriesTeamId" = g."losingTeamId"
    where g."completedAt" >= '2024-10-18'
      and (s."completedAt" is null or s."winningSeriesTeamId" is not null)
      and g."winningTeamScore" > g."losingTeamScore" and g."losingTeamScore" >= 0
    order by g."completedAt", g."createdAt", g.id
  `);
  const players = new Map();
  const getPlayer = id => players.get(id) ?? { id, elo: 250, sharePrice: 100 };
  let history = [];
  for (const game of rows) {
    if (new Set([...game.winners, ...game.losers]).size !== 4) continue;
    const ratings = getGameRatings({
      winners: game.winners.map(getPlayer),
      losers: game.losers.map(getPlayer),
      margin: game.margin
    });
    for (const { elo, snapshot: row } of ratings) {
      players.set(row.playerId, {
        id: row.playerId,
        elo,
        sharePrice: row.price
      });
      history.push({
        ...row,
        gameId: game.id,
        createdAt: game.completedAt,
        isReconstructed: true
      });
    }
    if (history.length >= 1000) {
      await tx('sharePrices').insert(history);
      history = [];
    }
  }
  if (history.length) await tx('sharePrices').insert(history);
  await tx.raw(`
    update players p set "sharePrice" = latest.price
    from (
      select distinct on ("playerId") "playerId", price
      from "sharePrices" order by "playerId", id desc
    ) latest where latest."playerId" = p.id
  `);
};

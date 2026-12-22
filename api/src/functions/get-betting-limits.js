import { DateTime } from 'luxon';

export default async ({ tx, playerId, seasonId, now }) => {
  const week = DateTime.fromJSDate(now, { zone: 'America/Chicago' }).startOf(
    'week'
  );
  const { reserved, boosted } = await tx('bets')
    .join('seriesTeams', 'seriesTeams.id', 'bets.seriesTeamId')
    .join('series', 'series.id', 'seriesTeams.seriesId')
    .where('bets.playerId', playerId)
    .whereNotNull('bets.quotedProfit')
    .first(
      tx.raw(
        `sum(case when bets."isActive" then bets."quotedProfit"
                  else coalesce(bets."paidOutAmount", 0) - bets.amount end)
         filter (where series."seasonId" = ?) as reserved`,
        [seasonId]
      ),
      tx.raw(
        `bool_or(bets."isBoosted" and bets."createdAt" >= ? and bets."createdAt" < ?) as boosted`,
        [week.toJSDate(), week.plus({ weeks: 1 }).toJSDate()]
      )
    );

  return {
    remainingProfit: Math.max(0, 20000 - Number(reserved)),
    boostAvailable: !boosted,
    maxStake: 2500,
    maxProfit: 5000,
    boostPercent: 25,
    maxBoost: 500
  };
};

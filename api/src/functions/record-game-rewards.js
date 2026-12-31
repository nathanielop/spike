import playingPayout from '#src/constants/playing-payout.js';
import getGameRatings from '#src/functions/get-game-ratings.js';
import settleOptions from '#src/functions/settle-options.js';

export default async ({
  tx,
  gameId,
  winningTeamIds,
  losingTeamIds,
  margin,
  paidPlayerAmounts,
  totalBountiesPaid
}) => {
  const positions = await tx('optionPositions')
    .select(
      'id',
      'playerId',
      'ownerId',
      'kind',
      'strike',
      'shortStrike',
      'quantity',
      'remaining'
    )
    .whereIn('playerId', [...winningTeamIds, ...losingTeamIds])
    .where({ status: 'open' })
    .orderBy('id')
    .forUpdate();
  const expiringOwners = new Set(
    positions.filter(row => row.remaining === 1).map(row => row.ownerId)
  );
  const accounts = await tx('players')
    .whereIn('id', [
      ...winningTeamIds,
      ...losingTeamIds,
      ...expiringOwners,
      ...Object.keys(paidPlayerAmounts)
    ])
    .orderBy('id')
    .forUpdate()
    .select('id', 'elo', 'sharePrice', 'sharesOutstanding');
  const ratings = getGameRatings({
    winners: accounts.filter(p => winningTeamIds.includes(p.id)),
    losers: accounts.filter(p => losingTeamIds.includes(p.id)),
    margin
  });
  const payouts = await settleOptions(tx, positions, ratings);
  for (const { id } of accounts) {
    const credits = (paidPlayerAmounts[id] ?? 0) + (payouts.get(id) ?? 0);
    const rating = ratings.find(row => row.snapshot.playerId === id);
    if (!rating) {
      await tx('players').where({ id }).increment('credits', credits);
      continue;
    }
    const { elo, snapshot } = rating;
    const won = snapshot.margin > 0;
    const points = won
      ? Math.round(5 * (1 + Math.max(margin - snapshot.expectedMargin, 0)))
      : 0;
    const reward =
      playingPayout +
      (won ? 10 + Math.floor(totalBountiesPaid / winningTeamIds.length) : 0);
    await tx('players')
      .where({ id })
      .update({
        sharePrice: snapshot.price,
        elo,
        points: tx.raw('points + ?', [points]),
        credits: tx.raw('credits + ?', [credits + reward])
      });
  }
  await tx('sharePrices').insert(
    ratings.map(({ snapshot }) => ({ ...snapshot, gameId }))
  );
};

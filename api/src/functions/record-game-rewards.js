import playingPayout from '#src/constants/playing-payout.js';
import getCreditIndex from '#src/functions/get-credit-index.js';
import getGameRatings from '#src/functions/get-game-ratings.js';
import lockFunds from '#src/functions/lock-funds.js';
import rebalanceFunds from '#src/functions/rebalance-funds.js';
import recordCreditFlow from '#src/functions/record-credit-flow.js';
import recordFundPrices from '#src/functions/record-fund-prices.js';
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
  await lockFunds(tx);
  const positions = await tx('optionPositions')
    .select(
      'id',
      'playerId',
      'fundSymbol',
      'ownerId',
      'kind',
      'strike',
      'shortStrike',
      'bodyRadius',
      'wingWidth',
      'isShort',
      'quantity',
      'remaining'
    )
    .where(query =>
      query
        .whereIn('playerId', [...winningTeamIds, ...losingTeamIds])
        .orWhereNotNull('fundSymbol')
    )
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
    .select(
      'id',
      'elo',
      'sharePrice',
      'sharesOutstanding',
      'houseShares',
      'housePremium'
    );
  const ratings = getGameRatings({
    winners: accounts.filter(p => winningTeamIds.includes(p.id)),
    losers: accounts.filter(p => losingTeamIds.includes(p.id)),
    margin,
    creditIndex: await getCreditIndex(tx)
  });
  const fundPrices = await recordFundPrices(tx, gameId, ratings);
  const payouts = await settleOptions(tx, positions, ratings, fundPrices);
  let issued = 0;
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
    const baseReward = playingPayout + (won ? 10 : 0);
    issued += baseReward;
    const reward =
      baseReward +
      (won ? Math.floor(totalBountiesPaid / winningTeamIds.length) : 0);
    await tx('players')
      .where({ id })
      .update({
        sharePrice: snapshot.price,
        elo,
        points: tx.raw('points + ?', [points]),
        credits: tx.raw('credits + ?', [credits + reward])
      });
  }
  await recordCreditFlow(tx, 'match', issued);
  await tx('sharePrices').insert(
    ratings.map(({ snapshot }) => ({ ...snapshot, gameId }))
  );
  if (!(await tx('fundHoldings').where({ symbol: 'FORM' }).first())) {
    await rebalanceFunds(tx, [
      'FORM',
      'EDGE',
      'CLUTCH',
      'TOTAL',
      'TOTX',
      'FRMX'
    ]);
  }
};

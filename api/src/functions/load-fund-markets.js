import funds from '#src/constants/funds.js';
import shareScale from '#src/constants/share-scale.js';
import getOptionModel from '#src/functions/get-option-model.js';
import loadFundHoldings from '#src/functions/load-fund-holdings.js';
import playingPlayerIds from '#src/functions/playing-player-ids.js';

export default async tx => {
  const portfolios = await tx('fundPortfolios').orderBy('symbol');
  const holdings = await loadFundHoldings(tx);
  const inPlay = !!(await playingPlayerIds(tx).first());
  const recent = await tx
    .from(
      tx('fundPrices')
        .select(
          'id',
          'symbol',
          'level',
          'previousPrice',
          'price',
          tx.raw(
            'row_number() over (partition by symbol order by id desc) as rank'
          )
        )
        .as('prices')
    )
    .where('rank', '<=', 30)
    .orderBy('id', 'desc');
  return new Map(
    portfolios.map(({ symbol, revision, supply, rebalancedAt }) => {
      const rows = recent.filter(p => p.symbol === symbol);
      const sharePrice = rows[0]?.price ?? 100;
      const level = Number(rows[0]?.level ?? 100 * shareScale);
      const members = holdings.filter(row => row.symbol === symbol);
      const invested = members.reduce(
        (sum, row) => sum + row.microsPerShare * row.gamePrice,
        0
      );
      return [
        symbol,
        {
          symbol,
          ...funds[symbol],
          leverage: funds[symbol].leverage ?? 1,
          sharePrice,
          level,
          priceId: revision,
          supply: Number(supply),
          rebalancedAt,
          inPlay,
          isActive: members.length >= 2,
          cashWeight: 1 - invested / level,
          members: members.map(member => ({
            ...member,
            currentWeight: (member.microsPerShare * member.gamePrice) / level
          })),
          model: getOptionModel(
            sharePrice,
            rows.map(p => Math.abs(p.price - p.previousPrice)),
            funds[symbol].leverage
          )
        }
      ];
    })
  );
};

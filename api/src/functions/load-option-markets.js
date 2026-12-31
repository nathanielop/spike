import maxShareChange from '#src/constants/max-share-change.js';
import getGamePrice from '#src/functions/get-game-price.js';
import getOptionModel from '#src/functions/get-option-model.js';
import playingPlayerIds from '#src/functions/playing-player-ids.js';

export default async (tx, ids, { includeHouse = true } = {}) => {
  if (!ids.length) return new Map();
  const prices = tx('sharePrices')
    .whereNotNull('gameId')
    .whereColumn('playerId', 'p.id')
    .orderBy('id', 'desc')
    .limit(30)
    .select(
      'id',
      tx.raw('least(?::int, abs(price - "previousPrice")) as move', [
        maxShareChange
      ])
    );
  const players = await tx('players as p')
    .whereIn('p.id', ids)
    .select(
      'p.id',
      'p.name',
      'p.sharePrice',
      'p.sharesOutstanding',
      ...(includeHouse ? ['p.houseShares', 'p.housePremium'] : []),
      'p.isActive',
      tx.raw('p.id in (?) as "inPlay"', [playingPlayerIds(tx)]),
      tx.raw('(select json_agg(h order by h.id desc) from (?) h) as prices', [
        prices
      ])
    );
  return new Map(
    players.map(({ prices, ...player }) => {
      const sharePrice = getGamePrice(player);
      return [
        player.id,
        {
          ...player,
          sharePrice,
          priceId: prices?.[0].id ?? 0,
          model: getOptionModel(sharePrice, prices?.map(p => p.move) ?? [])
        }
      ];
    })
  );
};

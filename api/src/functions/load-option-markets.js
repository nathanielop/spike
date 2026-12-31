import getOptionModel from '#src/functions/get-option-model.js';
import playingPlayerIds from '#src/functions/playing-player-ids.js';

export default async (tx, ids) => {
  if (!ids.length) return new Map();
  const prices = tx('sharePrices')
    .whereColumn('playerId', 'p.id')
    .orderBy('id', 'desc')
    .limit(30)
    .select('id', tx.raw('least(26, abs(price - "previousPrice")) as move'));
  const players = await tx('players as p')
    .whereIn('p.id', ids)
    .select(
      'p.id',
      'p.name',
      'p.sharePrice',
      'p.isActive',
      tx.raw('p.id in (?) as "inPlay"', [playingPlayerIds(tx)]),
      tx.raw('(select json_agg(h order by h.id desc) from (?) h) as prices', [
        prices
      ])
    );
  return new Map(
    players.map(({ prices, ...player }) => [
      player.id,
      {
        ...player,
        priceId: prices?.[0].id ?? 0,
        model: getOptionModel(player.sharePrice, prices?.map(p => p.move) ?? [])
      }
    ])
  );
};

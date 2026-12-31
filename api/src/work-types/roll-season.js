import createId from '#src/functions/create-id.js';
import createSeasonItems from '#src/functions/create-season-items.js';
import recordCreditFlow from '#src/functions/record-credit-flow.js';

const seasonLength = 1000 * 60 * 60 * 24 * 30 * 3;

const places = [
  { badge: '🥇', name: 'Winner', prize: 2_500 },
  { badge: '🥈', name: '2nd Place', prize: 1_000 },
  { badge: '🥉', name: '3rd Place', prize: 500 }
];

const fn = async ({ load }) => {
  await load.tx.transaction(async tx => {
    const now = new Date();
    const currentSeason = await tx('seasons')
      .whereNull('endedAt')
      .where('endsAt', '<=', now)
      .forUpdate()
      .first();
    if (!currentSeason) return;

    const winners = await tx('players')
      .select('id')
      .limit(places.length)
      .orderBy('points', 'desc')
      .forUpdate();

    let issued = 0;
    for (const [i, winner] of winners.entries()) {
      const { badge, name, prize } = places[i];
      issued += prize;
      const itemId = createId();
      await tx('items').insert({
        id: itemId,
        attributes: { children: badge },
        isForSale: false,
        name: `JTSpike Season ${currentSeason.season} ${name}`,
        price: 0,
        type: 'badge',
        createdAt: now
      });
      await tx('itemPurchases').insert({
        id: createId(),
        isEquipped: false,
        playerId: winner.id,
        itemId,
        createdAt: now
      });
      await tx('players').where({ id: winner.id }).increment('credits', prize);
    }

    await recordCreditFlow(tx, 'season', issued);
    await tx('players').update({ points: 0 });
    await tx('seasons')
      .where({ id: currentSeason.id })
      .update({
        endedAt: now,
        endsAt: null,
        firstPlacePlayerId: winners[0]?.id ?? null,
        secondPlacePlayerId: winners[1]?.id ?? null,
        thirdPlacePlayerId: winners[2]?.id ?? null
      });

    const season = currentSeason.season + 1;
    await tx('seasons').insert({
      id: createId(),
      season,
      createdAt: now,
      endsAt: new Date(now.getTime() + seasonLength)
    });
    await createSeasonItems({ tx, season, createdAt: now });
  });
};

export default Object.assign(fn, { runEvery: 60 * 1000 });

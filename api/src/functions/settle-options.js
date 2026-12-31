import optionPayoff from '#src/functions/option-payoff.js';

export default async (tx, positions, ratings, fundPrices) => {
  const totals = new Map();
  if (!positions.length) return totals;
  const prices = new Map(
    ratings.map(({ snapshot, gamePrice }) => [snapshot.playerId, gamePrice])
  );
  const expirations = [];
  const continuing = [];
  for (const position of positions) {
    if (position.remaining > 1) {
      continuing.push(position.id);
      continue;
    }
    const price = position.fundSymbol
      ? fundPrices.get(position.fundSymbol)
      : prices.get(position.playerId);
    if (!price) throw new Error('Missing settlement price.');
    const payout = optionPayoff(position, price) * position.quantity;
    expirations.push({ id: position.id, price, payout });
    totals.set(position.ownerId, (totals.get(position.ownerId) ?? 0) + payout);
  }
  if (continuing.length) {
    await tx('optionPositions')
      .whereRaw('id = any(?::integer[])', [continuing])
      .decrement('remaining', 1);
  }
  if (expirations.length) {
    await tx.raw(
      `
      update "optionPositions" p
      set status = 'expired', remaining = 0, payout = result.payout,
          "closedAt" = now(), "closePrice" = result.price
      from jsonb_to_recordset(?::jsonb) as result(id integer, price integer, payout bigint)
      where p.id = result.id
    `,
      [JSON.stringify(expirations)]
    );
  }
  return totals;
};

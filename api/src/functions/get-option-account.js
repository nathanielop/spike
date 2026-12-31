export default (tx, ownerId) =>
  tx('players')
    .where({ id: ownerId })
    .first(
      'credits',
      tx.raw('coalesce((?), 0) as "lastOptionId"', [
        tx('optionPositions')
          .select('id')
          .where({ ownerId })
          .orderBy('id', 'desc')
          .limit(1)
      ])
    );

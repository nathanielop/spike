export default {
  up: tx =>
    tx.schema.alterTable('bets', table => {
      table.boolean('picksWinner').notNullable().defaultTo(true);
      table.jsonb('pointProps').notNullable().defaultTo('[]');
      table.check(
        '"picksWinner" or jsonb_array_length("pointProps") > 0',
        [],
        'hasBetSelection'
      );
    }),
  down: tx =>
    tx.schema.alterTable('bets', table => {
      table.dropChecks('hasBetSelection');
      table.dropColumns('picksWinner', 'pointProps');
    })
};

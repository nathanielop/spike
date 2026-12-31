export default {
  up: tx =>
    tx.schema.alterTable('grants', table => {
      table.text('roomPasscodeHash');
      table.boolean('isRoomLocked').notNullable().defaultTo(false);
      table.integer('roomAttempts').notNullable().defaultTo(0);
      table.datetime('roomRetryAt');
    }),
  down: tx =>
    tx.schema.alterTable('grants', table => {
      table.dropColumns(
        'roomPasscodeHash',
        'isRoomLocked',
        'roomAttempts',
        'roomRetryAt'
      );
    })
};

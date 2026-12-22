export default {
  up: async tx =>
    await tx.schema.table('players', t => {
      t.text('passwordHash').alter();
      t.text('publicKey');
    }),
  down: async tx =>
    await tx.schema.table('players', t => {
      t.text('passwordHash').notNullable().alter();
      t.dropColumn('publicKey');
    })
};

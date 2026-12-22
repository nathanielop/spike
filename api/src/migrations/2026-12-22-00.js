export default {
  up: async tx =>
    await tx.schema
      .createTable('passkeys', t => {
        t.text('id').primary();
        t.text('playerId')
          .notNullable()
          .references('players.id')
          .onDelete('CASCADE')
          .index();
        t.text('name').notNullable();
        t.text('credentialId').notNullable().unique();
        t.binary('publicKey').notNullable();
        t.bigInteger('counter').notNullable();
        t.datetime('createdAt').notNullable();
        t.datetime('lastUsedAt');
      })
      .createTable('passkeyChallenges', t => {
        t.text('challenge').primary();
        t.text('grantId').references('grants.id').onDelete('CASCADE');
        t.datetime('expiresAt').notNullable().index();
      }),
  down: async tx =>
    await tx.schema.dropTable('passkeyChallenges').dropTable('passkeys')
};

export default {
  up: tx =>
    tx.schema
      .createTable('slackAccounts', t => {
        t.text('playerId')
          .primary()
          .references('players.id')
          .onDelete('CASCADE');
        t.text('teamId').notNullable();
        t.text('userId').notNullable();
        t.text('emailAddress').notNullable();
        t.unique(['teamId', 'userId']);
        t.unique(['teamId', 'emailAddress']);
      })
      .createTable('slackLinkCodes', t => {
        t.text('teamId').notNullable();
        t.text('userId').notNullable();
        t.text('emailAddress').notNullable();
        t.text('codeHash').notNullable().unique();
        t.datetime('expiresAt').notNullable().index();
        t.primary(['teamId', 'userId']);
      }),
  down: tx => tx.schema.dropTable('slackLinkCodes').dropTable('slackAccounts')
};

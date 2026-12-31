export default {
  up: async tx => {
    await tx.schema.alterTable('quickGameLobbies', table => {
      table.datetime('announcementAt');
      table.uuid('announcementId');
      table.integer('announcementAttempts').notNullable().defaultTo(0);
      table.specificType('startOdds', 'double precision[]');
    });
    await tx.raw(`
      create index "quickGameAnnouncements" on "quickGameLobbies" ("teamId", "announcementAt")
      where "announcementAt" is not null
    `);
    await tx.raw(`
      update "quickGameLobbies" l
      set "announcementAt" = m.joined + interval '10 minutes',
          "announcementId" = gen_random_uuid()
      from (
        select "lobbyId", max("createdAt") as joined
        from "quickGameMembers"
        group by "lobbyId" having count(*) between 1 and 3
      ) m
      where l.id = m."lobbyId" and l.status = 'open' and l."expiresAt" > now()
    `);
  },
  down: tx =>
    tx.schema.alterTable('quickGameLobbies', table => {
      table.dropColumns(
        'announcementAt',
        'announcementId',
        'announcementAttempts',
        'startOdds'
      );
    })
};

export default {
  up: async tx => {
    await tx.raw(
      'alter table "optionPositions" drop constraint "optionPositions_check2"'
    );
    await tx.schema.alterTable('optionPositions', table => {
      table.integer('wingWidth');
      table.integer('bodyRadius');
      table.boolean('isShort').notNullable().defaultTo(false);
      table.check(
        `
        (not "isShort" and "wingWidth" is null and "bodyRadius" is null and (
          (kind in ('call','put') and "shortStrike" is null)
          or (kind = 'callSpread' and "shortStrike" is not null and "shortStrike" > strike)
          or (kind = 'putSpread' and "shortStrike" is not null and "shortStrike" < strike)
        )) or (
          "shortStrike" is null and "wingWidth" is not null and "wingWidth" > 0
          and "maxPayout" = "wingWidth" and "bodyRadius" is not null
          and strike::bigint - "bodyRadius" - "wingWidth" > 1
          and ((kind='ironCondor' and "bodyRadius">0) or (kind='ironButterfly' and "bodyRadius"=0))
        )
      `,
        [],
        'covered_option_structure'
      );
    });
  }
};

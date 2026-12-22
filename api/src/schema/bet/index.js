import createDbType from '#src/functions/create-db-type.js';

export default createDbType({
  table: 'bets',
  local: {
    amount: 'integer',
    isActive: 'boolean',
    isBoosted: 'boolean',
    quotedProfit: { nullable: 'integer' },
    paidOutAmount: { nullable: 'integer' },
    payRate: 'number'
  },
  fields: { teamName: { nullable: 'string' } },
  references: {
    player: 'player'
  }
});

import pointProps from '#src/constants/point-props.js';
import createDbType from '#src/functions/create-db-type.js';

export default createDbType({
  table: 'bets',
  local: {
    amount: 'integer',
    isActive: 'boolean',
    isBoosted: 'boolean',
    picksWinner: 'boolean',
    pointProps,
    quotedProfit: { nullable: 'integer' },
    paidOutAmount: { nullable: 'integer' },
    payRate: 'number'
  },
  fields: { teamName: { nullable: 'string' } },
  references: {
    player: 'player'
  }
});

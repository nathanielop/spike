import createDbType from '#src/functions/create-db-type.js';

export default createDbType({
  table: 'grants',
  local: {
    secret: { type: 'string' },
    isRoomLocked: 'boolean'
  },
  fields: {
    hasRoomPasscode: {
      type: 'boolean',
      resolve: ({ object }) => !!object.roomPasscodeHash
    },
    player: {
      type: { nullable: 'player' },
      resolve: async ({ context: { load }, object }) => {
        const grant = await load('grants', object.id);
        return grant.isRoomLocked ? null : { id: grant.playerId };
      }
    }
  }
});

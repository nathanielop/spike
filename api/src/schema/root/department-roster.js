import departments from '#src/constants/departments.js';
import PublicError from '#src/constants/public-error.js';

export default {
  type: {
    object: {
      departments: { arrayOf: 'string' },
      players: {
        arrayOf: {
          object: {
            id: 'id',
            name: 'string',
            department: { nullable: 'string' }
          }
        }
      }
    }
  },
  resolve: async ({ context: { player, load } }) => {
    if (!player?.isSuperAdmin) {
      throw new PublicError('Only a super admin can manage departments.');
    }
    return {
      departments: Object.values(departments),
      players: await load
        .tx('players')
        .select('id', 'name', 'department')
        .orderBy('name')
    };
  }
};

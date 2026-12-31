import createEnumType from '#src/functions/create-enum-type.js';

export default {
  arrayOf: {
    object: {
      game: 'integer',
      side: createEnumType(['over', 'under']),
      line: 'number'
    }
  },
  maxLength: 3
};

import amounts from '#src/constants/new-year-credits.js';
import createEnumType from '#src/functions/create-enum-type.js';

export default {
  object: {
    drop: {
      type: createEnumType(Object.keys(amounts)),
      defaultValue: 'original'
    }
  },
  defaultValue: {}
};

import PublicError from '#src/constants/public-error.js';

export default {
  type: 'integer',
  validate: ({ value }) => {
    if (![3, 5, 10].includes(value)) {
      throw new PublicError('Choose expiration after 3, 5 or 10 games.');
    }
    return value;
  }
};

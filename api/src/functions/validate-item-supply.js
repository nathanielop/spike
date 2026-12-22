import PublicError from '#src/constants/public-error.js';

export default ({ rarity, limitedTo }) => {
  if (rarity === 'legendary' && !(limitedTo >= 1 && limitedTo <= 3)) {
    throw new PublicError(
      'Legendary items must be limited to 1, 2, or 3 copies.'
    );
  }
};

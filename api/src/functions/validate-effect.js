import effects from '#src/constants/effect-collection.js';
import expansion from '#src/constants/effect-expansion.js';
import PublicError from '#src/constants/public-error.js';

export default ({ type, attributes }) => {
  if (
    type === 'effect' &&
    ![...effects, ...expansion].some(
      item => item.attributes.effect === attributes?.effect
    )
  ) {
    throw new PublicError('Choose a supported profile effect.');
  }
};

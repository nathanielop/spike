import effects from '#src/constants/effect-collection.js';
import PublicError from '#src/constants/public-error.js';

export default ({ type, attributes }) => {
  if (
    type === 'effect' &&
    !effects.some(item => item.attributes.effect === attributes?.effect)
  ) {
    throw new PublicError('Choose a supported profile effect.');
  }
};

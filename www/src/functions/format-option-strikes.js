import getOptionLegs from '#src/functions/get-option-legs.js';

export default option =>
  [...new Set(getOptionLegs(option).map(leg => leg.strike))].join('/');

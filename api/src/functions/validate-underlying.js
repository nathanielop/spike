import PublicError from '#src/constants/public-error.js';

export default ({ value }) => {
  if (!!value.fundSymbol === !!value.playerId) {
    throw new PublicError('Choose one player or ETF.');
  }
  return value;
};

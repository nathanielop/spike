import getSharePremium from '#src/functions/get-share-premium.js';

export default ({
  sharePrice,
  sharesOutstanding = 0,
  houseShares = 0,
  housePremium = houseShares
}) =>
  sharePrice - housePremium - getSharePremium(sharesOutstanding - houseShares);

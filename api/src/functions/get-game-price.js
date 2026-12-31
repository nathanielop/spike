import getSharePremium from '#src/functions/get-share-premium.js';

export default ({ sharePrice, sharesOutstanding = 0, houseShares = 0 }) =>
  sharePrice - houseShares - getSharePremium(sharesOutstanding - houseShares);

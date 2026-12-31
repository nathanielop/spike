import getFundDemand from '#src/functions/get-fund-demand.js';
import getShareTotal from '#src/functions/get-share-total.js';

export default ({ sharePrice, members }, shares) =>
  members.reduce(
    (sum, { microsPerShare, pooledMicros, outstanding, housePremium }) =>
      sum +
      getShareTotal(
        housePremium,
        outstanding,
        getFundDemand(pooledMicros, shares * microsPerShare)
      ),
    Math.abs(shares) * sharePrice
  );

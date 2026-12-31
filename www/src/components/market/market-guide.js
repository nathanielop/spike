export default () => (
  <details className='market-guide text-sm'>
    <summary className='font-bold cursor-pointer'>How prices move</summary>
    <p>
      <b>Shares.</b> Each player starts at 100 cr. Wins raise the price and
      losses lower it. Beating the margin predicted by Elo earns a bigger gain.
      An upset by 11 points moves the price more than a routine win by two.
      Prices track player ratings and the credit supply index, move up to 26 cr
      per game and have a 1 cr floor.
    </p>
    <p>
      <b>Demand.</b> The first share held by players or funds adds 1 cr. Each
      doubling adds another 1 cr, up to 12 cr. The automated house trader buys
      more when it sees a larger discount. Its orders typically move the price
      by 1 cr per 10 shares, with up to 10 cr of total price impact per player.
      Selling reverses that impact. Options use game prices alone.
    </p>
    <p>
      <b>ETFs.</b> Buying or selling ETF shares trades the underlying players.
      Fills include the change in demand. Leveraged funds target twice the daily
      return of their benchmark. Price changes are limited to 26 cr per game for
      standard funds and 52 cr for 2× funds. Baskets reset daily at 4 am CT
      after live matches end.
    </p>
    <p>
      <b>Portfolio.</b> Holdings show what selling now would pay. Returns
      compare that value plus sales and payouts with opening holdings plus
      purchases over the last 24 hours, 7 days and 30 days. Rewards are
      excluded.
    </p>
    <p>
      <b>Week %</b> shows the change since Monday at midnight in Chicago. Top
      Movers ranks the biggest percentage gains and losses over the same period.
      Both include games and trades.
    </p>
    <p>
      <b>Price history.</b> The list shows up to 12 days of activity. Day, week
      and month candles include trades. Game candles show matches only.
      Reconstructed prices use past scores and estimated Elo ratings.
    </p>
  </details>
);

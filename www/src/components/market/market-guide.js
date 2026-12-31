export default () => (
  <details className='market-guide text-sm'>
    <summary className='font-bold cursor-pointer'>How prices move</summary>
    <p>
      <b>Shares.</b> Each player starts at 100 cr. Wins raise the price and
      losses lower it. Beating the margin predicted by Elo earns a bigger gain.
      An upset by 11 points moves the price more than a routine win by two.
      Prices track player ratings over time, move up to 26 cr per game and have
      a 1 cr floor.
    </p>
    <p>
      <b>Demand.</b> The first share held adds 1 cr. Each doubling of shares
      held across the market adds another 1 cr, up to 12 cr. Selling reverses
      those steps. Your holdings show what selling them now would pay. Options
      use the game price alone.
    </p>
    <p>
      <b>Day %</b> shows the change since midnight in Chicago. Weekly movers
      rank the biggest percentage gains and losses since Monday. Both include
      games and trades.
    </p>
    <p>
      <b>Price history.</b> The list shows up to 12 days of activity. Day, week
      and month candles include trades. Game candles show matches only.
      Reconstructed prices use past scores and estimated Elo ratings.
    </p>
  </details>
);

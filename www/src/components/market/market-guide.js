export default () => (
  <details className='market-guide text-sm'>
    <summary className='font-bold cursor-pointer'>How prices move</summary>
    <p>
      <b>Shares.</b> Each player starts at 100 cr. Winners gain and losers drop
      after each game. The change is 4 cr plus the winning margin minus the
      margin predicted by Elo, rounded to at least 1 cr. A team expected to lose
      by 6 that wins 11–0 gains 21 cr per share. Prices stop at 1 cr.
    </p>
    <p>
      <b>Price history.</b> The list shows up to 12 days played and the last
      game’s change. Tap a player to explore candles by game, day, week or month
      in Chicago time. Reconstructed prices use past scores and estimated Elo
      ratings.
    </p>
  </details>
);

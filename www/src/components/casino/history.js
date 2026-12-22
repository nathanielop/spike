import formatNumber from '#src/functions/format-number.js';
import titleize from '#src/functions/titleize.js';

export default ({ rounds }) => (
  <section className='casino-history panel'>
    <h2>Recent rounds</h2>
    <table>
      <thead>
        <tr>
          <th>Game</th>
          <th>Bet</th>
          <th>Return</th>
          <th>Net</th>
        </tr>
      </thead>
      <tbody>
        {rounds.map(({ version, game, amount, payout }) => (
          <tr key={version}>
            <td>{titleize(game)}</td>
            <td>{formatNumber(amount)}</td>
            <td>{payout === null ? 'In play' : formatNumber(payout)}</td>
            <td
              className={
                payout > amount
                  ? 'text-green-700'
                  : payout !== null && payout < amount
                    ? 'text-red-700'
                    : ''
              }
            >
              {payout === null
                ? '—'
                : formatNumber(payout - amount, { signDisplay: 'exceptZero' })}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </section>
);

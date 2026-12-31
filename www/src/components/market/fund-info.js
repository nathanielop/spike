import { DateTime } from 'luxon';

import formatNumber from '#src/functions/format-number.js';

export default ({ fund, expanded }) => {
  const {
    issuer,
    description,
    supply,
    department,
    members,
    cashWeight,
    rebalancedAt
  } = fund;
  const pct = value =>
    formatNumber(value, { style: 'percent', maximumFractionDigits: 1 });
  const asOf =
    rebalancedAt &&
    DateTime.fromISO(rebalancedAt, { zone: 'America/Chicago' }).toFormat(
      'MMM d'
    );
  const invested = supply > 0;
  return (
    <section className='fund-info' aria-label='Fund composition'>
      <p>
        <b>{issuer}</b> · {description}
      </p>
      {members.length > 0 ? (
        <details open={expanded}>
          <summary>
            {invested ? 'Fund holdings' : 'Target portfolio'} ·{' '}
            {formatNumber(members.length)} players
          </summary>
          <div className='fund-weights' aria-hidden='true'>
            {members.map(row => (
              <span
                key={row.playerId}
                style={{
                  width:
                    (row.currentWeight * 100) / Math.max(1, 1 - cashWeight) +
                    '%'
                }}
              />
            ))}
          </div>
          <div className='fund-table' tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>Player</th>
                  <th>{invested ? 'Shares' : 'Per unit'}</th>
                  <th>Target</th>
                  <th>Weight</th>
                </tr>
              </thead>
              <tbody>
                {members.map(row => (
                  <tr key={row.playerId}>
                    <th scope='row'>{row.name}</th>
                    <td>
                      {formatNumber(
                        (invested ? row.heldMicros : row.microsPerShare) / 1e6,
                        { maximumFractionDigits: 4 }
                      )}
                    </td>
                    <td>{pct(row.weight * fund.leverage)}</td>
                    <td>{pct(row.currentWeight)}</td>
                  </tr>
                ))}
                {Math.abs(cashWeight) >= 0.0005 && (
                  <tr className='cash-row'>
                    <th scope='row'>{cashWeight < 0 ? 'Financing' : 'Cash'}</th>
                    <td>—</td>
                    <td>—</td>
                    <td>{pct(cashWeight)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <p className='fund-caption'>
            {invested
              ? formatNumber(supply) +
                (supply === 1 ? ' ETF share' : ' ETF shares') +
                ' outstanding'
              : 'No shares issued'}{' '}
            · Rebalances daily at 4 am CT{asOf ? ' · ' + asOf : ''}
          </p>
          {fund.leverage > 1 ? (
            <p className='fund-caption'>
              Daily reset · {pct(1 - cashWeight)} exposure · ±52 cr per game
              limit
            </p>
          ) : (
            cashWeight >= 0.0005 && (
              <p className='fund-caption'>
                Targets apply to invested credits. Weights include cash.
              </p>
            )
          )}
        </details>
      ) : (
        <p className='fund-caption'>
          {invested ? 'In cash. Existing shares can still be sold. ' : ''}
          {department
            ? 'Needs at least two players assigned to this department.'
            : 'Waiting for enough eligible players.'}
        </p>
      )}
    </section>
  );
};

import { useEffect } from 'endr';

import ActiveGames from '#src/components/active-games.js';
import formatNumber from '#src/functions/format-number.js';

export default ({ bets, refresh }) => {
  useEffect(() => {
    if (!bets.some(bet => bet.isActive)) return;
    const timer = globalThis.setInterval(() => {
      if (!globalThis.document.hidden) refresh();
    }, 30000);
    return () => globalThis.clearInterval(timer);
  }, [bets, refresh]);

  return (
    <div className='space-y-4'>
      <h1>Bets</h1>
      <ActiveGames />
      <h2 className='text-xl font-bold'>Recent bets</h2>
      <div className='panel divide-y'>
        {!bets.length && (
          <p className='muted p-8 text-center'>
            No bets yet. Look for View odds on a ranked match.
          </p>
        )}
        {bets.map(bet => {
          const net = (bet.paidOutAmount ?? 0) - bet.amount;
          return (
            <div
              key={bet.id}
              className='flex items-center justify-between gap-4 px-4 py-4 text-sm'
            >
              <div className='min-w-0'>
                <strong className='block truncate'>
                  {bet.teamName ?? 'Team'}
                </strong>
                <div className='muted'>
                  {new Date(bet.createdAt).toLocaleDateString()} ·{' '}
                  {formatNumber(bet.amount)} staked
                </div>
                {bet.isBoosted && (
                  <span className='text-xs font-bold text-blue-700'>
                    Weekly boost
                  </span>
                )}
              </div>
              <div className='text-right shrink-0 tabular-nums'>
                {bet.isActive ? (
                  <>
                    <strong>Pending</strong>
                    {bet.quotedProfit != null && (
                      <div className='muted'>
                        +{formatNumber(bet.quotedProfit)} if won
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <strong
                      className={net < 0 ? 'text-red-700' : 'text-green-700'}
                    >
                      {formatNumber(net, { signDisplay: 'exceptZero' })} cr
                    </strong>
                    <div className='muted'>
                      {formatNumber(bet.paidOutAmount ?? 0)} returned
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

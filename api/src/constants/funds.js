import departments from '#src/constants/departments.js';

export default {
  TOTAL: {
    name: 'Total Market',
    issuer: 'Vonguard',
    description: 'Equal weight across all active players'
  },
  FORM: {
    issuer: 'uShares',
    name: 'Hot Hand',
    description: 'Win rate over the last 10 games',
    metric: stats => stats.wins / stats.games
  },
  EDGE: {
    issuer: 'Vonguard',
    name: 'Overachievers',
    description:
      'Average points above the predicted margin over the last 10 games',
    metric: stats => stats.edge / stats.games
  },
  CLUTCH: {
    issuer: 'uShares',
    name: 'Closers',
    description: 'Wins by two or three points over the last 10 games',
    metric: stats => stats.closeWins
  },
  TOTX: {
    name: 'Total Market 2×',
    issuer: 'Vonguard',
    description: 'Targets twice the daily return of TOTAL',
    leverage: 2,
    benchmark: 'TOTAL'
  },
  FRMX: {
    name: 'Hot Hand 2×',
    issuer: 'uShares',
    description: 'Targets twice the daily return of FORM',
    leverage: 2,
    benchmark: 'FORM'
  },
  ...Object.fromEntries(
    Object.entries(departments).map(([symbol, name]) => [
      symbol,
      {
        name,
        issuer: 'Spike Street',
        department: name,
        description: `Equal weight across players assigned to ${name}`
      }
    ])
  )
};

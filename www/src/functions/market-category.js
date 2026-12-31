export default row => {
  if (!row.symbol) return 'Players';
  if (row.leverage > 1) return 'Leveraged';
  if (row.department) return 'Departments';
  return row.symbol === 'TOTAL' ? 'Market' : 'Stats';
};

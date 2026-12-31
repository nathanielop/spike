import formatNumber from '#src/functions/format-number.js';

export default rate =>
  formatNumber(rate, {
    style: 'percent',
    signDisplay: 'exceptZero',
    maximumFractionDigits: Math.abs(rate) >= 1 ? 1 : 2
  });

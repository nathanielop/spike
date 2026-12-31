import formatNumber from '#src/functions/format-number.js';

export default value => {
  const digits = Math.abs(value) >= 100 ? 1 : 3;
  return formatNumber(Math.round(value * 1000) / 1000 || 0, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });
};

import marketCategory from '#src/functions/market-category.js';

export default (row, term, extra = '') => {
  const normalize = text =>
    text
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replaceAll('×', 'x');
  const tokens = normalize(term).trim().split(/\s+/);
  const ticker = (row.symbol ?? row.ticker ?? '').toLowerCase();
  const text = normalize(
    [
      (row.player ?? row).name,
      ticker,
      row.issuer,
      row.symbol ? 'ETF' : '',
      marketCategory(row),
      extra
    ].join(' ')
  );
  return tokens.every(token =>
    token.startsWith('$')
      ? ticker.startsWith(token.slice(1))
      : text.includes(token)
  );
};

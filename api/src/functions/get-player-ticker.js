import funds from '#src/constants/funds.js';

export default (name, used) => {
  const words =
    name
      .toUpperCase()
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .match(/[A-Z]+/g) ?? [];
  const base =
    words.length > 1
      ? words[0][0] + words.at(-1).slice(0, 3)
      : (words[0]?.slice(0, 4) ?? 'PLR');
  let ticker = base;
  let suffix = 1;
  while (
    used.has(ticker) ||
    ticker in funds ||
    ['CLUB', 'LEAD', 'CHASE'].includes(ticker)
  ) {
    ticker = base + ++suffix;
  }
  return ticker;
};

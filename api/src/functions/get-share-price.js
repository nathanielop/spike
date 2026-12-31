export default ({ price, won, margin, expectedMargin }) => {
  const movement = Math.max(1, Math.round(4 + margin - expectedMargin));
  return Math.max(1, price + (won ? movement : -movement));
};

export default cards => {
  const ranks = cards.map(card => (card % 13) + 1);
  const total = ranks.reduce((sum, rank) => sum + Math.min(rank, 10), 0);
  return total <= 11 && ranks.includes(1) ? total + 10 : total;
};

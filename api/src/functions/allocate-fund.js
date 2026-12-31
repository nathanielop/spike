export default (basket, budget, prices) => {
  if (basket.length < 2) return [];
  return basket.map(member => ({
    ...member,
    microsPerShare: Math.floor(
      (budget * member.weight) / prices.get(member.playerId)
    )
  }));
};

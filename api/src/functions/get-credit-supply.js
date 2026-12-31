import policy from '#src/constants/credit-supply.js';

export default async tx => {
  const rows = await tx('creditSupply')
    .orderBy('asOf', 'desc')
    .limit(policy.days + 1);
  const { level, asOf, growth, reserveCents, reserveShares } = rows[0];
  const history = rows
    .slice(0, -1)
    .map((row, i) => ({ open: rows[i + 1].level, close: row.level }))
    .reverse();
  return {
    level,
    asOf,
    growth,
    reserveCredits: reserveCents / 100,
    reserveShares,
    change: level / rows.at(-1).level - 1,
    history,
    reservePercent: policy.reservePercent,
    passThrough: policy.passThrough,
    monthlyCap: policy.monthlyCap
  };
};

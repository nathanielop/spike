export default async (tx, source, amount) => {
  if (!Number.isSafeInteger(amount)) throw new Error('Invalid credit flow.');
  if (amount) await tx('creditFlows').insert({ source, amount });
};

export default async tx =>
  (await tx('creditSupply').orderBy('asOf', 'desc').first('level')).level;

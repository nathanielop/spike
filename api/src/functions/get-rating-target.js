export default (elo, creditIndex = 100) =>
  (100 + (elo - 250) / 6) * (creditIndex / 100);

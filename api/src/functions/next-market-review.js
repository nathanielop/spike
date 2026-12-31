export default (now, filled, random = Math.random) => {
  const seconds = filled ? 75 + random() * 120 : 35 + random() * 50;
  return new Date(now.getTime() + Math.round(seconds * 1000));
};

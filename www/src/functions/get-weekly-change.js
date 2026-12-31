export default (history, start, end) => {
  const days = history.filter(candle => {
    const time = Date.parse(candle.startedAt);
    return time >= start && time < end;
  });
  if (!days.length) return { change: 0, rate: 0, played: false };
  const open = days[0].open;
  const close = days.at(-1).close;
  const change = Math.round((close - open) * 100) / 100;
  return {
    open,
    close,
    change,
    rate: change / open,
    played: days.some(row => row.games > 0)
  };
};

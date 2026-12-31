const tradingDay = new globalThis.Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago'
});

const levels = prices => {
  const sorted = [...prices.values()].sort((a, b) => b - a);
  const quarter = Math.ceil(sorted.length / 4);
  const mean = rows =>
    Math.round(
      (100 * rows.reduce((sum, price) => sum + price, 0)) / rows.length
    ) / 100;
  return [
    mean(sorted),
    mean(sorted.slice(0, quarter)),
    mean(sorted.slice(-quarter))
  ];
};

export default listings => {
  const indices = [
    { symbol: 'CLUB', name: 'Club', level: null, history: [] },
    { symbol: 'LEAD', name: 'Leaders', level: null, history: [] },
    { symbol: 'CHASE', name: 'Chasers', level: null, history: [] }
  ];
  const prices = new Map();
  const days = new Map();
  for (const { id, sharePrice, isActive, history } of listings) {
    if (!isActive || !history?.length) continue;
    prices.set(id, sharePrice);
    for (const candle of history) {
      const time = new Date(candle.startedAt);
      const key = tradingDay.format(time);
      const day = days.get(key) ?? { startedAt: time, opens: [], games: 0 };
      if (time < day.startedAt) day.startedAt = time;
      day.opens.push([id, candle.open]);
      day.games += candle.games;
      days.set(key, day);
    }
  }
  if (!prices.size) return indices;
  let close = levels(prices);
  indices.forEach((index, i) => {
    index.level = close[i];
  });
  const recent = [...days.values()]
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, 30);
  for (const { startedAt, opens, games } of recent) {
    for (const [id, value] of opens) prices.set(id, value);
    const open = levels(prices);
    indices.forEach((index, i) =>
      index.history.unshift({
        startedAt,
        open: open[i],
        close: close[i],
        games
      })
    );
    close = open;
  }
  return indices;
};

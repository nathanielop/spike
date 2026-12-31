import optionPayoff from '#src/functions/option-payoff.js';

export default (spot, steps, scale = 1) => {
  const origins = [spot, 1];
  const paths = [[new Map([[0, 1]]), new Map()]];
  return (option, games) => {
    while (paths.length <= games) {
      const next = [new Map(), new Map()];
      for (const [origin, states] of paths.at(-1).entries()) {
        for (const [offset, chance] of states) {
          for (const [step, weight] of steps) {
            const move = offset + step;
            const atFloor = origins[origin] + move * scale <= 1;
            const bucket = next[atFloor ? 1 : origin];
            const key = atFloor ? 0 : move;
            bucket.set(key, (bucket.get(key) ?? 0) + chance * weight);
          }
        }
      }
      paths.push(next);
    }
    let fair = 0;
    for (const [origin, states] of paths[games].entries()) {
      for (const [offset, chance] of states) {
        fair += optionPayoff(option, origins[origin] + offset * scale) * chance;
      }
    }
    return fair;
  };
};

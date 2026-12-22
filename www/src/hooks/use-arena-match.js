import { useCallback, useEffect, useRef } from 'endr';

import loadMatch from '#src/functions/load-match.js';

export default (games, idle, onStart) => {
  const seen = useRef(new Set());
  const open = useCallback(
    match => {
      for (const game of games ?? []) seen.current.add(game.series.id);
      seen.current.add(match.series.id);
      onStart(match);
    },
    [games, onStart]
  );

  useEffect(() => {
    if (!idle || !games) return;
    const latest = games
      .map(game => game.series)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
    if (!latest || seen.current.has(latest.id)) return;

    let disposed = false;
    const resume = async () => {
      try {
        const match = await loadMatch(latest.id);
        if (!disposed && match && !globalThis.document.hidden) {
          open(match);
        }
      } catch {
        return;
      }
    };
    resume();
    return () => {
      disposed = true;
    };
  }, [games, idle, open]);

  return open;
};

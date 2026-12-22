import { useEffect, useRef } from 'endr';

import pave from '#src/constants/pave.js';
import loadMatch from '#src/functions/load-match.js';

const { document, setTimeout, clearTimeout } = globalThis;

export default (idle, onStart) => {
  const opened = useRef(new Set());
  useEffect(() => {
    if (!idle) return;
    let disposed = false;
    let timer;
    let checking = false;
    const check = async () => {
      if (checking || disposed || document.hidden) return;
      checking = true;
      clearTimeout(timer);
      try {
        const { quickGame } = await pave.execute({
          query: { quickGame: { seriesId: {} } }
        });
        if (!quickGame || disposed) return;
        const { seriesId } = quickGame;
        if (seriesId && !opened.current.has(seriesId)) {
          const match = await loadMatch(seriesId);
          if (!disposed && match && !document.hidden) {
            opened.current.add(seriesId);
            onStart(match);
            return;
          }
        }
        timer = setTimeout(check, 4000);
      } catch {
        if (!disposed) timer = setTimeout(check, 15000);
      } finally {
        checking = false;
      }
    };
    check();
    document.addEventListener('visibilitychange', check);
    return () => {
      disposed = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [idle, onStart]);
};

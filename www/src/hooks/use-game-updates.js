import { useEffect } from 'endr';

import subscribeGames from '#src/functions/subscribe-games.js';

export default (refresh, enabled = true, topic = 'games') => {
  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    let running = false;
    let pending = false;
    const unsubscribe = subscribeGames(async change => {
      if (change === 'market' && topic !== 'market') return;
      if (running) {
        pending = true;
        return;
      }
      running = true;
      try {
        do {
          pending = false;
          await refresh(() => !disposed && !globalThis.document.hidden);
        } while (!disposed && pending);
      } finally {
        running = false;
      }
    });
    return () => {
      disposed = true;
      unsubscribe();
    };
  }, [refresh, enabled, topic]);
};

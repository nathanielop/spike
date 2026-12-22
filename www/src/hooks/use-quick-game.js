import { useCallback, useRef } from 'endr';

import pave from '#src/constants/pave.js';
import loadMatch from '#src/functions/load-match.js';
import useGameUpdates from '#src/hooks/use-game-updates.js';

export default (idle, onStart) => {
  const opened = useRef(new Set());
  const check = useCallback(
    async isCurrent => {
      try {
        const { quickGame } = await pave.execute({
          query: { quickGame: { seriesId: {} } }
        });
        const id = quickGame?.seriesId;
        if (!id || opened.current.has(id) || !isCurrent()) return;
        const match = await loadMatch(id);
        if (match && isCurrent()) {
          opened.current.add(id);
          onStart(match);
        }
      } catch {
        return;
      }
    },
    [onStart]
  );
  useGameUpdates(check, idle);
};

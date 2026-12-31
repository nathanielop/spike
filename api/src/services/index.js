import { createServiceController } from 'bootman';

import db from '#src/services/db.js';
import http from '#src/services/http.js';
import marketTrader from '#src/services/market-trader.js';
import processWork from '#src/services/process-work.js';
import quickGames from '#src/services/quick-games.js';

export default createServiceController({
  http,
  db,
  processWork,
  quickGames,
  marketTrader
});

import { promisify } from 'node:util';

import server from '#src/constants/server.js';
import gameEvents from '#src/services/game-events.js';

const { console } = globalThis;

export default {
  dependsOn: ['db'],
  start: async () => {
    await gameEvents.start();
    await promisify(server.listen.bind(server, 80))();
    console.log('HTTP Started');
  },
  stop: async () => {
    const closed = promisify(server.close.bind(server))();
    await gameEvents.stop();
    await closed;
    console.log('HTTP Stopped');
  }
};

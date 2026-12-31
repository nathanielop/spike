import { DateTime } from 'luxon';

export default (now = DateTime.now()) => {
  const local = now.setZone('America/Chicago');
  const opening = local.startOf('day').set({ hour: 4 });
  return local < opening ? opening.minus({ days: 1 }) : opening;
};

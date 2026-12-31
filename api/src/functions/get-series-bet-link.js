import config from '#src/config.js';
import getBettingStatus from '#src/functions/get-betting-status.js';

export default async (load, series) => {
  if (!config.jtspike.appUrl) return;
  const status = await getBettingStatus({ load, series, now: new Date() });
  if (status !== 'open') return;
  const url = new globalThis.URL('/profile', config.jtspike.appUrl);
  url.searchParams.set('bet', 'true');
  url.searchParams.set('seriesId', series.id);
  return { linkUrl: url.href, linkText: 'Place your bets' };
};

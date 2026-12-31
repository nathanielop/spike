import config from '#src/config.js';

const { AbortSignal, URL } = globalThis;

export default async (method, params) => {
  const { botToken } = config.slack;
  if (!botToken) throw new Error('Slack bot token is missing.');
  const url = new URL(`https://slack.com/api/${method}`);
  const headers = { Authorization: `Bearer ${botToken}` };
  const options = {
    headers,
    signal: AbortSignal.timeout(5000),
    redirect: 'error'
  };
  if (method === 'users.info') {
    url.searchParams.set('user', params.user);
  } else {
    options.method = 'POST';
    headers['Content-Type'] = 'application/json; charset=utf-8';
    options.body = JSON.stringify(params);
  }

  const response = await globalThis.fetch(url, options);
  if (!response.ok) {
    const error = new Error(
      `Slack ${method} returned HTTP ${response.status}.`
    );
    if (response.status === 429) {
      const seconds = Number(response.headers.get('retry-after'));
      if (Number.isFinite(seconds) && seconds > 0) error.retryAfter = seconds;
    }
    throw error;
  }
  const data = await response.json();
  if (!data.ok) {
    const error = new Error(`Slack ${method} failed.`);
    error.code = data.error;
    throw error;
  }
  return data;
};

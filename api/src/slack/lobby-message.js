import { DateTime } from 'luxon';

import config from '#src/config.js';

export default ({ lobby, players, start }) => {
  const isOpen = lobby.status === 'open';
  const started = lobby.status === 'started';
  const title = {
    open: `Quick game · ${players.length}/4 players`,
    started: 'Quick game · Match started',
    expired: 'Quick game · Time expired',
    empty: 'Quick game · Lobby closed'
  }[lobby.status];
  const playerName = player => player.name.replace(/\s+/g, ' ').trim();
  const blocks = [
    { type: 'header', text: { type: 'plain_text', text: title } }
  ];
  const fallback = [title];
  if (started) {
    const teams = [0, 1].map(
      team =>
        `Team ${team + 1} · ${players
          .filter(p => p.team === team)
          .map(playerName)
          .join(' & ')}` + (start ? ` (${start.percentages[team]})` : '')
    );
    const { linkUrl, linkText } = start?.link ?? {
      linkUrl: new globalThis.URL('/profile', config.jtspike.appUrl).href,
      linkText: 'View active games in JTSpike'
    };
    blocks.push(
      {
        type: 'section',
        fields: teams.map(text => ({ type: 'plain_text', text }))
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `<${linkUrl}|${linkText}>`
        }
      }
    );
    fallback.push(...teams, linkUrl);
  } else if (isOpen) {
    const expiry = DateTime.fromJSDate(new Date(lobby.expiresAt)).setZone(
      'America/Chicago'
    );
    const time = expiry.toFormat('h:mm a ZZZZ');
    const roster =
      players.map((p, i) => `${i + 1}. ${playerName(p)}`).join('\n') ||
      'Be the first to join.';
    const remaining = 4 - players.length;
    const format =
      'The fourth player starts a best-of-three match with random teams.';
    blocks.push(
      {
        type: 'section',
        text: { type: 'plain_text', text: `${format}\n\n${roster}` }
      },
      {
        type: 'context',
        elements: [
          {
            type: 'mrkdwn',
            text: `${remaining} spot${remaining === 1 ? '' : 's'} left · 30-minute lobby · Closes <!date^${expiry.toUnixInteger()}^{time}|${time}>`
          }
        ]
      },
      {
        type: 'actions',
        elements: [
          {
            type: 'button',
            action_id: 'qg_join',
            text: { type: 'plain_text', text: 'Join' },
            style: 'primary',
            value: lobby.id
          },
          {
            type: 'button',
            action_id: 'qg_leave',
            text: { type: 'plain_text', text: 'Leave' },
            value: lobby.id
          }
        ]
      }
    );
    fallback.push(format, roster, `Closes at ${time}.`);
  } else {
    const text =
      lobby.status === 'expired'
        ? 'The lobby expired before four players joined. Use /qg to try again.'
        : 'Everyone left. Use /qg to open another game.';
    blocks.push({ type: 'section', text: { type: 'plain_text', text } });
    fallback.push(text);
  }
  const text = fallback
    .join('\n')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
  return { text, blocks };
};

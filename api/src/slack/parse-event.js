import { URLSearchParams } from 'node:url';

export default (url, body) => {
  const form = new URLSearchParams(body.toString('utf8'));
  if (url === '/slack/commands') {
    if (form.get('command') !== '/qg') return;
    const text = form.get('text')?.trim();
    if (text && !['leave', 'link'].includes(text)) return;
    return {
      teamId: form.get('team_id'),
      channelId: form.get('channel_id'),
      userId: form.get('user_id'),
      action: text || 'join',
      lobbyId: null
    };
  }

  if (url !== '/slack/actions') return;
  let payload;
  try {
    payload = JSON.parse(form.get('payload'));
  } catch {
    return;
  }
  if (
    payload?.type !== 'block_actions' ||
    !Array.isArray(payload.actions) ||
    payload.actions.length !== 1
  ) {
    return;
  }
  const [button] = payload.actions;
  if (button?.action_id !== 'qg_join' && button?.action_id !== 'qg_leave') {
    return;
  }
  if (
    typeof button.value !== 'string' ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(button.value)
  ) {
    return;
  }
  return {
    teamId: payload.team?.id,
    channelId: payload.channel?.id,
    userId: payload.user?.id,
    action: button.action_id === 'qg_join' ? 'join' : 'leave',
    lobbyId: button.value
  };
};

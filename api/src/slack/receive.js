import { Buffer } from 'node:buffer';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { clearTimeout, setTimeout } from 'node:timers';

import parseEvent from '#src/slack/parse-event.js';

export default async (request, response, { slack, db }) => {
  const finish = status => {
    if (response.writableEnded) return;
    response.statusCode = status;
    response.end();
  };

  if (!slack.signingSecret || !slack.botToken || !slack.teamId) {
    return finish(404);
  }
  const timestamp = request.headers['x-slack-request-timestamp'];
  const signature = request.headers['x-slack-signature'];
  if (
    !/^\d{10}$/.test(timestamp) ||
    Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp)) > 300 ||
    !/^v0=[0-9a-f]{64}$/.test(signature)
  ) {
    return finish(401);
  }

  const maxBytes = 256 * 1024;
  if (Number(request.headers['content-length']) > maxBytes) return finish(413);

  const deadline = setTimeout(() => finish(503), 2500);
  try {
    const chunks = [];
    let bytes = 0;
    for await (const chunk of request.iterator({ destroyOnReturn: false })) {
      bytes += chunk.length;
      if (bytes > maxBytes || response.writableEnded) {
        request.resume();
        return finish(413);
      }
      chunks.push(chunk);
    }
    const body = Buffer.concat(chunks, bytes);
    const expected = createHmac('sha256', slack.signingSecret)
      .update(`v0:${timestamp}:`)
      .update(body)
      .digest();
    if (!timingSafeEqual(expected, Buffer.from(signature.slice(3), 'hex'))) {
      return finish(401);
    }

    const event = parseEvent(request.url, body);
    if (
      !event ||
      ![event.channelId, event.userId].every(
        id => typeof id === 'string' && /^[A-Za-z0-9]{1,64}$/.test(id)
      )
    ) {
      return finish(400);
    }
    if (event.teamId !== slack.teamId) return finish(403);
    if (response.writableEnded) return;

    await db('quickGameEvents')
      .insert({
        id: createHash('sha256').update(signature).digest('hex'),
        ...event,
        createdAt: new Date()
      })
      .onConflict('id')
      .ignore();
    return finish(200);
  } catch {
    return finish(503);
  } finally {
    clearTimeout(deadline);
  }
};

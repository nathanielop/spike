import http from 'http';

import { execute, validateQuery } from 'pave';

import config from '#src/config.js';
import db from '#src/constants/db.js';
import PublicError from '#src/constants/public-error.js';
import createLoad from '#src/functions/create-load.js';
import schema from '#src/schema/index.js';
import gameEvents from '#src/services/game-events.js';
import receiveSlack from '#src/slack/receive.js';

const { console } = globalThis;

const { version } = config;

const maxPayload = 1024 * 1024;

export default http.createServer(async (request, response) => {
  if (
    request.method === 'POST' &&
    (request.url === '/slack/commands' || request.url === '/slack/actions')
  ) {
    return receiveSlack(request, response, { slack: config.slack, db });
  }

  response.setHeader('Access-Control-Allow-Origin', '*');

  if (request.url === '/version') return response.end(version);

  if (request.url === '/game-events' && request.method === 'POST') {
    const context = { load: createLoad() };
    try {
      let grantKey = '';
      for await (const chunk of request) {
        grantKey += chunk;
        if (grantKey.length > 4096) throw new PublicError('Invalid grant key');
      }
      await schema.root.resolve({ input: { grantKey }, context, path: [] });
      if (!context.player) throw new PublicError('Sign in to follow games.');
    } catch {
      response.statusCode = 401;
      return response.end('Sign in to follow games.');
    }
    return gameEvents.subscribe(response, context.player.id);
  }

  if (request.url === '/pave' && request.method === 'POST') {
    let query;
    try {
      let body = '';
      request.on('data', chunk => (body += chunk));
      await new Promise(resolve => request.on('end', resolve));

      if (!body) {
        response.statusCode = 400;
        return response.end('A payload must be provided');
      } else if (body.length > maxPayload) {
        response.statusCode = 413;
        return response.end('Payload too large');
      }

      ({ query } = JSON.parse(body));

      query = validateQuery({ query, schema, type: 'root' });
    } catch (er) {
      response.statusCode = 400;
      return response.end(er.message);
    }

    try {
      const data = await execute({
        query,
        context: { load: createLoad() },
        schema,
        type: 'root'
      });
      response.setHeader('Content-Type', 'application/json');
      response.statusCode = 200;
      return response.end(JSON.stringify(data));
    } catch (er) {
      const isPublic = er instanceof PublicError;
      const statusCode = isPublic ? 400 : 500;
      response.statusCode = statusCode;
      if (statusCode === 500) console.log(er);
      return response.end(
        isPublic
          ? er.message
          : 'Something went wrong on our end. Please try again later.'
      );
    }
  }

  response.statusCode = 404;
  response.end('Not found');
});

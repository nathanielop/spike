import jwt from 'jsonwebtoken';

import config from '#src/config.js';
import createId from '#src/functions/create-id.js';

export default async (context, playerId) => {
  const id = createId();
  const secret = jwt.sign(
    { data: { id, player: { id: playerId } } },
    config.jtspike.sharedKey,
    { expiresIn: 604800000 }
  );
  const [grant] = await context.load
    .tx('grants')
    .insert({ id, secret, playerId, createdAt: new Date() })
    .returning('*');
  context.grant = grant;
  return { createdGrant: { id } };
};

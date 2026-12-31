import bcrypt from 'bcrypt';

import PublicError from '#src/constants/public-error.js';
import createLoad from '#src/functions/create-load.js';
import issueGrant from '#src/functions/issue-grant.js';

export default {
  type: 'string',
  input: {
    object: {
      passcode: 'string',
      lockOnReturn: { type: 'boolean', defaultValue: true }
    }
  },
  resolve: async ({
    input: { passcode, lockOnReturn },
    context: { load, grant }
  }) => {
    if (!grant?.isRoomLocked) {
      throw new PublicError('No locked match room found.');
    }
    const secret = await load.tx.transaction(async tx => {
      const row = tx('grants').where({ id: grant.id });
      const current = await row.clone().forUpdate().first();
      if (!current?.isRoomLocked) {
        throw new PublicError('This session has ended.');
      }
      if (current.roomRetryAt > Date.now()) {
        throw new PublicError('Too many attempts. Try again in a minute.');
      }
      if (
        !/^\d{6}$/.test(passcode) ||
        !(await bcrypt.compare(passcode, current.roomPasscodeHash))
      ) {
        const attempts = current.roomAttempts + 1;
        await row.update({
          roomAttempts: attempts % 5,
          roomRetryAt: attempts === 5 ? new Date(Date.now() + 60000) : null
        });
        return;
      }
      const next = { load: createLoad({ tx }) };
      await issueGrant(next, current.playerId);
      if (lockOnReturn) {
        await tx('grants')
          .where({ id: next.grant.id })
          .update({ roomPasscodeHash: current.roomPasscodeHash });
      }
      await row.delete();
      return next.grant.secret;
    });
    if (!secret) throw new PublicError('Incorrect passcode.');
    return secret;
  }
};

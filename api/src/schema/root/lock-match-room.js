import bcrypt from 'bcrypt';

import PublicError from '#src/constants/public-error.js';

export default {
  type: 'boolean',
  input: { object: { passcode: { nullable: 'string' } } },
  resolve: async ({
    input: { passcode },
    context: { load, grant, player }
  }) => {
    if (!player?.isAdmin || !grant) {
      throw new PublicError('Sign in as an admin to lock this match room.');
    }
    if (!grant.roomPasscodeHash && !/^\d{6}$/.test(passcode)) {
      throw new PublicError('Choose a six-digit passcode.');
    }
    const roomPasscodeHash =
      grant.roomPasscodeHash ?? (await bcrypt.hash(passcode, 10));
    const updated = await load
      .tx('grants')
      .where({ id: grant.id, isRoomLocked: false })
      .update({ isRoomLocked: true, roomPasscodeHash });
    if (!updated) throw new PublicError('This match room is already locked.');
    return true;
  }
};

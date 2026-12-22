import bcrypt from 'bcrypt';

import PublicError from '#src/constants/public-error.js';
import issueGrant from '#src/functions/issue-grant.js';

export default {
  type: 'root',
  input: {
    object: {
      emailAddress: 'email',
      password: { type: 'string', typeInput: { minLength: 8 } }
    }
  },
  resolve: async ({ context, input: { emailAddress, password } }) => {
    const [player] = await context.load.tx
      .select('*')
      .from('players')
      .where({ emailAddress });

    if (
      !player?.passwordHash ||
      !(await bcrypt.compare(password, player.passwordHash))
    ) {
      throw new PublicError(
        'The email address or password does not match our records.'
      );
    }

    return issueGrant(context, player.id);
  }
};

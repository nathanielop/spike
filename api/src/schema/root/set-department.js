import departments from '#src/constants/departments.js';
import funds from '#src/constants/funds.js';
import PublicError from '#src/constants/public-error.js';
import lockFunds from '#src/functions/lock-funds.js';
import notifyMarketChange from '#src/functions/notify-market-change.js';
import rebalanceFunds from '#src/functions/rebalance-funds.js';

export default {
  type: 'boolean',
  input: { object: { playerId: 'id', department: { nullable: 'string' } } },
  resolve: async ({
    context: { player, load },
    input: { playerId, department }
  }) => {
    if (!player?.isSuperAdmin) {
      throw new PublicError('Only a super admin can manage departments.');
    }
    if (
      department !== null &&
      !Object.values(departments).includes(department)
    ) {
      throw new PublicError('Choose a valid department.');
    }
    return load.tx.transaction(async tx => {
      await lockFunds(tx);
      const person = await tx('players')
        .where({ id: playerId })
        .first('department');
      if (!person) throw new PublicError('Player not found.');
      if (person.department === department) return true;
      await tx('players').where({ id: playerId }).update({ department });
      const changed = Object.keys(funds).filter(
        symbol =>
          funds[symbol].department &&
          [person.department, department].includes(funds[symbol].department)
      );
      const unheld = await tx('fundPortfolios')
        .whereIn('symbol', changed)
        .where({ supply: 0 })
        .whereNotIn(
          'symbol',
          tx('optionPositions')
            .whereNotNull('fundSymbol')
            .where({ status: 'open' })
            .select('fundSymbol')
        )
        .pluck('symbol');
      await rebalanceFunds(tx, unheld);
      if (!unheld.length) await notifyMarketChange(tx);
      return true;
    });
  }
};

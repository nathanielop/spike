import PublicError from '#src/constants/public-error.js';
import createId from '#src/functions/create-id.js';
import createLoad from '#src/functions/create-load.js';
import getBettingLimits from '#src/functions/get-betting-limits.js';
import getBettingStatus from '#src/functions/get-betting-status.js';
import getQuotedProfit from '#src/functions/get-quoted-profit.js';
import getSeriesTeams from '#src/functions/get-series-teams.js';
import notifyGameChange from '#src/functions/notify-game-change.js';

export default {
  type: 'root',
  input: {
    object: {
      amount: { type: 'integer', typeInput: { min: 1 } },
      teamId: 'id',
      isBoosted: { type: 'boolean', defaultValue: false },
      expectedProfit: { type: 'integer', typeInput: { min: 1 } }
    }
  },
  resolve: async ({
    context: { load, player },
    input: { amount, teamId, isBoosted, expectedProfit }
  }) => {
    if (!player) throw new PublicError('Sign in to place a bet.');
    const playerId = player.id;
    const id = createId();
    await load.tx.transaction(async tx => {
      const series = await tx('series')
        .where('id', tx('seriesTeams').select('seriesId').where({ id: teamId }))
        .forUpdate()
        .first();
      if (!series) throw new PublicError('This team is unavailable.');
      const bettor = await tx('players')
        .where({ id: playerId })
        .forUpdate()
        .first();
      if (!bettor || amount > bettor.credits) {
        throw new PublicError(
          'You do not have enough credits to place this bet.'
        );
      }

      const now = new Date();
      const currentLoad = createLoad({ tx });
      const status = await getBettingStatus({
        load: currentLoad,
        playerId,
        series,
        now
      });
      if (status !== 'open') throw new PublicError(status);
      const teams = await getSeriesTeams(currentLoad, series);
      if (
        teams.some(
          t => t.id !== teamId && t.players.some(p => p.id === playerId)
        )
      ) {
        throw new PublicError('You cannot bet against yourself.');
      }

      const { odds } = teams.find(t => t.id === teamId);
      const limits = await getBettingLimits({
        tx,
        playerId,
        seasonId: series.seasonId,
        now
      });
      const quotedProfit = getQuotedProfit({ amount, odds, isBoosted, limits });
      if (quotedProfit !== expectedProfit) {
        throw new PublicError(
          'The odds changed. Refresh the quote and try again.'
        );
      }

      await tx('players').where({ id: playerId }).decrement('credits', amount);
      await tx('bets').insert({
        id,
        isActive: true,
        playerId,
        seriesTeamId: teamId,
        amount,
        payRate: 1 / odds,
        quotedProfit,
        isBoosted,
        createdAt: now
      });
      await notifyGameChange(tx, player.id);
    });

    return { createdBet: { id } };
  }
};

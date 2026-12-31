import pointProps from '#src/constants/point-props.js';
import PublicError from '#src/constants/public-error.js';
import createId from '#src/functions/create-id.js';
import createLoad from '#src/functions/create-load.js';
import getBettingLimits from '#src/functions/get-betting-limits.js';
import getBettingStatus from '#src/functions/get-betting-status.js';
import getQuotedProfit from '#src/functions/get-quoted-profit.js';
import getSeriesTeams from '#src/functions/get-series-teams.js';
import getTicketOdds from '#src/functions/get-ticket-odds.js';
import notifyGameChange from '#src/functions/notify-game-change.js';

export default {
  type: 'root',
  input: {
    object: {
      amount: { type: 'integer', typeInput: { min: 1 } },
      teamId: 'id',
      picksWinner: { type: 'boolean', defaultValue: true },
      pointProps: { ...pointProps, defaultValue: [] },
      isBoosted: { type: 'boolean', defaultValue: false },
      expectedProfit: { type: 'integer', typeInput: { min: 1 } }
    }
  },
  resolve: async ({
    context: { load, player },
    input: {
      amount,
      teamId,
      picksWinner,
      pointProps,
      isBoosted,
      expectedProfit
    }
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
      const participant = teams.find(t =>
        t.players.some(p => p.id === playerId)
      );
      if (participant && pointProps.length) {
        throw new PublicError('Only spectators can bet on points.');
      }
      if (participant && participant.id !== teamId) {
        throw new PublicError('You cannot bet against yourself.');
      }

      const team = teams.find(t => t.id === teamId);
      if (!team) throw new PublicError('This team is unavailable.');
      const odds = await getTicketOdds({
        tx,
        series,
        team,
        picksWinner,
        pointProps
      });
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
        seriesTeamId: picksWinner ? teamId : teams[0].id,
        picksWinner,
        pointProps: JSON.stringify(pointProps),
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

import jwt from 'jsonwebtoken';

import config from '#src/config.js';
import PublicError from '#src/constants/public-error.js';
import checkRoomQuery from '#src/functions/check-room-query.js';
import activeGames from '#src/schema/root/active-games.js';
import casino from '#src/schema/root/casino.js';
import claimDailyReward from '#src/schema/root/claim-daily-reward.js';
import claimNewYearReward from '#src/schema/root/claim-new-year-reward.js';
import closeOption from '#src/schema/root/close-option.js';
import completeGame from '#src/schema/root/complete-game.js';
import createBet from '#src/schema/root/create-bet.js';
import createBounty from '#src/schema/root/create-bounty.js';
import createGame from '#src/schema/root/create-game.js';
import createGrant from '#src/schema/root/create-grant.js';
import createItemPurchase from '#src/schema/root/create-item-purchase.js';
import createItem from '#src/schema/root/create-item.js';
import createPlayer from '#src/schema/root/create-player.js';
import createSeriesAndGame from '#src/schema/root/create-series-and-game.js';
import currentGrant from '#src/schema/root/current-grant.js';
import currentSeason from '#src/schema/root/current-season.js';
import deleteBet from '#src/schema/root/delete-bet.js';
import deleteGame from '#src/schema/root/delete-game.js';
import deleteGrant from '#src/schema/root/delete-grant.js';
import deletePasskey from '#src/schema/root/delete-passkey.js';
import departmentRoster from '#src/schema/root/department-roster.js';
import fundHistory from '#src/schema/root/fund-history.js';
import itemRarities from '#src/schema/root/item-rarities.js';
import items from '#src/schema/root/items.js';
import lockMatchRoom from '#src/schema/root/lock-match-room.js';
import market from '#src/schema/root/market.js';
import newYearReward from '#src/schema/root/new-year-reward.js';
import openOption from '#src/schema/root/open-option.js';
import optionMarket from '#src/schema/root/option-market.js';
import passkeyOptions from '#src/schema/root/passkey-options.js';
import passkeys from '#src/schema/root/passkeys.js';
import player from '#src/schema/root/player.js';
import players from '#src/schema/root/players.js';
import purchaseCart from '#src/schema/root/purchase-cart.js';
import quickGame from '#src/schema/root/quick-game.js';
import registerPasskey from '#src/schema/root/register-passkey.js';
import series from '#src/schema/root/series.js';
import setDepartment from '#src/schema/root/set-department.js';
import signInWithPasskey from '#src/schema/root/sign-in-with-passkey.js';
import slackAccount from '#src/schema/root/slack-account.js';
import stats from '#src/schema/root/stats.js';
import tradeShares from '#src/schema/root/trade-shares.js';
import unlockMatchRoom from '#src/schema/root/unlock-match-room.js';
import updateItem from '#src/schema/root/update-item.js';
import updatePlayer from '#src/schema/root/update-player.js';
import updateSlackEmail from '#src/schema/root/update-slack-email.js';

const { sharedKey } = config.jtspike;

export default {
  defaultValue: {},
  type: {
    object: {
      activeGames,
      casino,
      passkeyOptions,
      registerPasskey,
      signInWithPasskey,
      passkeys,
      deletePasskey,
      departmentRoster,
      fundHistory,
      claimDailyReward,
      claimNewYearReward,
      closeOption,
      completeGame,
      createBet,
      createdBet: { nullable: 'bet' },
      createdBounty: { nullable: 'bounty' },
      createdItem: { nullable: 'item' },
      createdGame: { nullable: 'game' },
      createdGrant: { nullable: 'grant' },
      createdPlayer: { nullable: 'player' },
      createdSeries: { nullable: 'series' },
      createBounty,
      createGame,
      createGrant,
      createItemPurchase,
      createItem,
      createPlayer,
      createSeriesAndGame,
      currentGrant,
      currentSeason,
      deleteBet,
      deleteGame,
      deleteGrant,
      itemRarities,
      items,
      lockMatchRoom,
      market,
      newYearReward,
      openOption,
      optionMarket,
      purchaseCart,
      quickGame,
      players,
      player,
      series,
      setDepartment,
      slackAccount,
      stats,
      tradeShares,
      unlockMatchRoom,
      updateItem,
      updatePlayer,
      updateSlackEmail
    }
  },
  input: {
    object: {
      grantKey: { nullable: 'string' }
    },
    defaultValue: {}
  },
  resolve: async ({ input: { grantKey }, path, value, context, query }) => {
    // Clear load cache for nested queries
    // (necessary for processing updates & requerying loaded information)
    if (path.length > 0) context.load.clear();

    if (grantKey) {
      try {
        const token = jwt.verify(grantKey, sharedKey);
        const grant = await context.load('grants', token.data.id);
        if (
          !grant ||
          grant.secret !== grantKey ||
          grant.playerId !== token.data.player.id
        ) {
          throw new PublicError('Invalid grant key provided');
        }
        const player = await context.load('players', grant.playerId);
        context.grant = grant;
        context.player = player;
      } catch (er) {
        throw new PublicError('Invalid grant key provided');
      }
    }

    if (context.grant?.isRoomLocked) checkRoomQuery(query);
    return value;
  }
};

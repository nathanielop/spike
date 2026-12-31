import fundSymbol from '#src/constants/fund-symbol.js';
import optionGames from '#src/constants/option-games.js';
import PublicError from '#src/constants/public-error.js';
import getOptionAccount from '#src/functions/get-option-account.js';
import getOptionChain from '#src/functions/get-option-chain.js';
import loadFundMarkets from '#src/functions/load-fund-markets.js';
import loadOptionMarkets from '#src/functions/load-option-markets.js';

const quote = {
  kind: 'string',
  strike: 'integer',
  shortStrike: { nullable: 'integer' },
  bodyRadius: { nullable: 'integer' },
  wingWidth: { nullable: 'integer' },
  isShort: 'boolean',
  ask: 'integer',
  bid: 'integer',
  delta: 'number',
  gamma: 'number',
  theta: 'number',
  vega: 'number',
  maxPayout: 'integer'
};

const position = {
  object: {
    ...quote,
    id: 'integer',
    playerId: { nullable: 'id' },
    fundSymbol: { nullable: 'string' },
    name: 'string',
    sharePrice: 'integer',
    priceId: 'integer',
    inPlay: 'boolean',
    games: 'integer',
    remaining: 'integer',
    quantity: 'integer',
    entryPrice: 'integer',
    entryIv: 'number',
    status: 'string',
    isRepricingSale: 'boolean',
    payout: { nullable: 'integer' },
    createdAt: 'datetime',
    closedAt: { nullable: 'datetime' }
  }
};

const closedPosition = {
  object: {
    ...position.object,
    bid: 'number',
    delta: { nullable: 'number' },
    gamma: { nullable: 'number' },
    theta: { nullable: 'number' },
    vega: { nullable: 'number' }
  }
};

export default {
  type: {
    object: {
      credits: 'integer',
      lastOptionId: 'integer',
      sharePrice: { nullable: 'integer' },
      priceId: 'integer',
      iv: 'number',
      sampleSize: 'integer',
      maxMove: 'integer',
      inPlay: 'boolean',
      isActive: 'boolean',
      quotes: { arrayOf: { object: quote } },
      positions: { arrayOf: position },
      history: { arrayOf: closedPosition }
    }
  },
  input: {
    object: {
      playerId: { nullable: 'id' },
      fundSymbol: { nullable: fundSymbol },
      games: { ...optionGames, defaultValue: 5 }
    },
    defaultValue: {}
  },
  resolve: async ({
    context: { load, player },
    input: { playerId, fundSymbol: symbol, games }
  }) => {
    if (!player) throw new PublicError('Sign in to view options.');
    if (symbol && playerId) throw new PublicError('Choose one player or ETF.');
    const ownerId = player.id;
    return load.tx.transaction(
      async tx => {
        const account = await getOptionAccount(tx, ownerId);
        const owned = tx('optionPositions').where({ ownerId });
        if (playerId) owned.where({ playerId });
        if (symbol) owned.where({ fundSymbol: symbol });
        const open = await owned
          .clone()
          .where({ status: 'open' })
          .orderBy('id', 'desc');
        const closed = await owned
          .leftJoin('players', 'players.id', 'optionPositions.playerId')
          .whereNot('status', 'open')
          .orderBy('closedAt', 'desc')
          .orderBy('optionPositions.id', 'desc')
          .limit(20)
          .select(
            'optionPositions.*',
            tx.raw(`coalesce(players.name, "fundSymbol" || ' ETF') as name`)
          );
        const ids = new Set(open.map(row => row.playerId).filter(Boolean));
        if (playerId) ids.add(playerId);
        const markets = await loadOptionMarkets(tx, [...ids]);
        const funds =
          symbol || open.some(row => row.fundSymbol)
            ? await loadFundMarkets(tx)
            : null;
        const market = symbol ? funds.get(symbol) : markets.get(playerId);
        if (playerId && !market) throw new PublicError('Player not found.');
        return {
          ...account,
          sharePrice: market?.sharePrice ?? null,
          priceId: market?.priceId ?? 0,
          iv: market?.model.iv ?? 0,
          sampleSize: market?.model.sampleSize ?? 0,
          maxMove: market?.model.maxMove ?? 0,
          inPlay: market?.inPlay ?? false,
          isActive: market?.isActive ?? false,
          quotes:
            market && playerId !== ownerId && (!symbol || market.isActive)
              ? getOptionChain(market.model, games)
              : [],
          positions: open.map(row => {
            const { sharePrice, priceId, inPlay, name, model } = row.fundSymbol
              ? funds.get(row.fundSymbol)
              : markets.get(row.playerId);
            const { bid, delta, gamma, theta, vega } = model.quote({
              ...row,
              games: row.remaining
            });
            return {
              ...row,
              name: row.fundSymbol ? row.fundSymbol + ' ETF' : name,
              sharePrice,
              priceId,
              inPlay,
              bid,
              delta,
              gamma,
              theta,
              vega
            };
          }),
          history: closed.map(row => ({
            ...row,
            sharePrice: row.closePrice,
            priceId: 0,
            inPlay: false,
            bid: row.payout / row.quantity
          }))
        };
      },
      { isolationLevel: 'repeatable read', readOnly: true }
    );
  }
};

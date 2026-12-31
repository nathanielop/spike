import PublicError from '#src/constants/public-error.js';
import shareCandle from '#src/constants/share-candle.js';
import shareDemandLevels from '#src/constants/share-demand-levels.js';
import getCreditSupply from '#src/functions/get-credit-supply.js';
import getFundListings from '#src/functions/get-fund-listings.js';
import getGamePrice from '#src/functions/get-game-price.js';
import getLiveTrades from '#src/functions/get-live-trades.js';
import getMarketIndices from '#src/functions/get-market-indices.js';
import getPortfolioPerformance from '#src/functions/get-portfolio-performance.js';
import getShareCandles from '#src/functions/get-share-candles.js';
import getShareTotal from '#src/functions/get-share-total.js';
import playingPlayerIds from '#src/functions/playing-player-ids.js';

const trade = {
  object: {
    id: 'integer',
    name: 'string',
    createdAt: 'datetime',
    shares: 'integer',
    price: 'integer',
    total: 'integer',
    isRepricingSale: 'boolean',
    isHouse: 'boolean'
  }
};

export default {
  type: {
    object: {
      credits: 'integer',
      demandLevels: { arrayOf: 'integer' },
      creditSupply: {
        object: {
          level: 'number',
          asOf: 'datetime',
          growth: 'number',
          change: 'number',
          reserveCredits: 'number',
          reserveShares: 'integer',
          reservePercent: 'integer',
          passThrough: 'number',
          monthlyCap: 'number',
          history: { arrayOf: { object: { open: 'number', close: 'number' } } }
        }
      },
      performance: {
        arrayOf: {
          object: {
            days: 'integer',
            change: 'integer',
            rate: { nullable: 'number' }
          }
        }
      },
      indices: {
        arrayOf: {
          object: {
            name: 'string',
            symbol: 'string',
            level: { nullable: 'number' },
            history: {
              arrayOf: {
                object: {
                  startedAt: 'datetime',
                  open: 'number',
                  close: 'number',
                  games: 'integer'
                }
              }
            }
          }
        }
      },
      funds: {
        arrayOf: {
          object: {
            symbol: 'string',
            name: 'string',
            issuer: 'string',
            leverage: 'integer',
            description: 'string',
            department: { nullable: 'string' },
            sharePrice: 'integer',
            priceId: 'integer',
            shares: 'integer',
            holdingValue: 'integer',
            inPlay: 'boolean',
            isActive: 'boolean',
            history: { arrayOf: shareCandle },
            supply: 'integer',
            cashWeight: 'number',
            rebalancedAt: { nullable: 'datetime' },
            members: {
              arrayOf: {
                object: {
                  playerId: 'id',
                  name: 'string',
                  weight: 'number',
                  currentWeight: 'number',
                  score: { nullable: 'number' },
                  microsPerShare: 'integer',
                  heldMicros: 'integer',
                  pooledMicros: 'integer',
                  outstanding: 'integer',
                  houseShares: 'integer',
                  housePremium: 'integer'
                }
              }
            }
          }
        }
      },
      listings: {
        arrayOf: {
          object: {
            player: 'player',
            ticker: 'string',
            isSelf: 'boolean',
            shares: 'integer',
            outstanding: 'integer',
            houseShares: 'integer',
            housePremium: 'integer',
            gamePrice: 'integer',
            holdingValue: 'integer',
            inPlay: 'boolean',
            history: { arrayOf: shareCandle }
          }
        }
      },
      trades: { arrayOf: trade },
      activity: {
        arrayOf: {
          object: {
            ...trade.object,
            ticker: { nullable: 'string' },
            kind: { nullable: 'string' },
            strike: { nullable: 'integer' },
            shortStrike: { nullable: 'integer' },
            wingWidth: { nullable: 'integer' },
            bodyRadius: { nullable: 'integer' },
            games: { nullable: 'integer' }
          }
        }
      }
    }
  },
  resolve: async ({ context: { load, player } }) => {
    if (!player) throw new PublicError('Sign in to see the player market.');
    const ownerId = player.id;
    return load.tx.transaction(
      async tx => {
        const positions = tx('shareTrades')
          .select('playerId')
          .sum('shares as shares')
          .where({ ownerId })
          .groupBy('playerId');
        const listings = await tx('players as p')
          .leftJoin(positions.as('positions'), 'positions.playerId', 'p.id')
          .orderBy('p.name')
          .select(
            'p.id',
            'p.name',
            'p.ticker',
            'p.emailAddress',
            'p.isActive',
            'p.sharePrice',
            'p.sharesOutstanding',
            'p.houseShares',
            'p.housePremium',
            'positions.shares',
            tx.raw('p.id in (?) as "inPlay"', [playingPlayerIds(tx)]),
            tx.raw(
              '(select json_agg(h order by h."firstId") from (?) h) as history',
              [
                getShareCandles(tx, 'day')
                  .whereColumn('playerId', 'p.id')
                  .limit(30)
              ]
            )
          );
        const orders = tx('shareTrades as t')
          .leftJoin('players as p', 'p.id', 't.playerId')
          .select(
            't.id',
            't.shares',
            't.price',
            't.isRepricingSale',
            't.isHouse',
            't.createdAt',
            tx.raw(`coalesce(p.name, t."fundSymbol" || ' ETF') as name`),
            tx.raw(
              'coalesce(t.total, abs(t.shares::bigint) * t.price) as total'
            )
          )
          .orderBy('t.id', 'desc');
        const trades = await orders.clone().where({ ownerId }).limit(10);
        const activity = await getLiveTrades(tx, orders);
        const { credits } = await tx('players')
          .where({ id: ownerId })
          .first('credits');
        const funds = await getFundListings(tx, ownerId);
        return {
          credits,
          trades,
          activity,
          indices: getMarketIndices(listings),
          creditSupply: await getCreditSupply(tx),
          funds,
          performance: await getPortfolioPerformance(
            tx,
            ownerId,
            listings,
            funds
          ),
          demandLevels: shareDemandLevels,
          listings: listings.map(
            ({
              shares,
              sharesOutstanding,
              houseShares,
              housePremium,
              inPlay,
              history,
              ...player
            }) => {
              const outstanding = Number(sharesOutstanding) - houseShares;
              const gamePrice = getGamePrice({
                sharePrice: player.sharePrice,
                sharesOutstanding,
                houseShares,
                housePremium
              });
              const held = Number(shares ?? 0);
              return {
                player,
                ticker: player.ticker ?? player.id.toUpperCase(),
                isSelf: player.id === ownerId,
                shares: held,
                outstanding,
                houseShares,
                housePremium,
                gamePrice,
                holdingValue: getShareTotal(
                  gamePrice + housePremium,
                  outstanding,
                  -held
                ),
                inPlay,
                history: history?.slice(-12) ?? []
              };
            }
          )
        };
      },
      { isolationLevel: 'repeatable read', readOnly: true }
    );
  }
};

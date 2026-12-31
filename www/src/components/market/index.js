import { useEffect, useState } from 'endr';

import LoadingArea from '#src/components/loading-area.js';
import CreditSupply from '#src/components/market/credit-supply.js';
import IndexDetail from '#src/components/market/index-detail.js';
import Indices from '#src/components/market/indices.js';
import Listings from '#src/components/market/listings.js';
import LiveTrades from '#src/components/market/live-trades.js';
import Performance from '#src/components/market/performance.js';
import Positions from '#src/components/market/positions.js';
import Trade from '#src/components/market/trade.js';
import Trades from '#src/components/market/trades.js';
import WeeklyMovers from '#src/components/market/weekly-movers.js';
import Notice from '#src/components/notice.js';
import candleQuery from '#src/constants/candle-query.js';
import positionQuery from '#src/constants/position-query.js';
import shareTradeQuery from '#src/constants/share-trade-query.js';
import formatNumber from '#src/functions/format-number.js';
import useGameUpdates from '#src/hooks/use-game-updates.js';
import useMarketDay from '#src/hooks/use-market-day.js';
import usePave from '#src/hooks/use-pave.js';

export default ({ refresh, profileCredits }) => {
  const [selected, setSelected] = useState();
  const [tab, setTab] = useState('Players');
  const [showInactive, setShowInactive] = useState(false);
  const day = useMarketDay();
  const { data, error, execute } = usePave({
    skip: true,
    query: {
      market: {
        credits: {},
        demandLevels: {},
        creditSupply: {
          level: {},
          growth: {},
          change: {},
          asOf: {},
          reserveCredits: {},
          reserveShares: {},
          reservePercent: {},
          passThrough: {},
          monthlyCap: {},
          history: { open: {}, close: {} }
        },
        indices: {
          name: {},
          symbol: {},
          level: {},
          history: { startedAt: {}, open: {}, close: {}, games: {} }
        },
        performance: { days: {}, change: {}, rate: {} },
        funds: {
          symbol: {},
          name: {},
          issuer: {},
          leverage: {},
          description: {},
          department: {},
          sharePrice: {},
          priceId: {},
          shares: {},
          holdingValue: {},
          inPlay: {},
          isActive: {},
          supply: {},
          cashWeight: {},
          rebalancedAt: {},
          members: {
            name: {},
            playerId: {},
            weight: {},
            currentWeight: {},
            microsPerShare: {},
            heldMicros: {},
            pooledMicros: {},
            outstanding: {},
            housePremium: {}
          },
          history: candleQuery
        },
        listings: {
          ticker: {},
          isSelf: {},
          player: {
            id: {},
            name: {},
            avatarUrl: {},
            isActive: {},
            sharePrice: {}
          },
          shares: {},
          outstanding: {},
          houseShares: {},
          housePremium: {},
          gamePrice: {},
          holdingValue: {},
          inPlay: {},
          history: candleQuery
        },
        trades: shareTradeQuery,
        activity: {
          ...shareTradeQuery,
          ticker: {},
          kind: {},
          strike: {},
          shortStrike: {},
          bodyRadius: {},
          wingWidth: {},
          games: {}
        }
      },
      optionMarket: { $: {}, positions: positionQuery, history: positionQuery }
    }
  });
  useGameUpdates(execute, true, 'market');
  const market = data?.market;
  useEffect(() => {
    if (market && market.credits !== profileCredits) refresh();
  }, [market, profileCredits, refresh]);
  if (!market) return error ? <Notice>{error}</Notice> : <LoadingArea />;
  const { credits, listings, trades, indices, funds, performance } = market;
  const { optionMarket } = data;
  const assets = [...listings, ...funds];
  const select = row => setSelected(row.symbol ?? row.player.id);
  const listing = assets.find(
    row => (row.symbol ?? row.player.id) === selected
  );
  const index = indices.find(row => row.symbol === selected);
  const shareValue = assets.reduce(
    (sum, { holdingValue }) => sum + holdingValue,
    0
  );
  const optionValue = optionMarket.positions.reduce(
    (sum, { bid, quantity }) => sum + bid * quantity,
    0
  );
  return (
    <div className='market space-y-3 sm:space-y-4'>
      <div className='market-overview'>
        <h1>Player market</h1>
        <div>
          <span>Shares</span>
          <b>{formatNumber(shareValue)} cr</b>
        </div>
        <div>
          <span>Options</span>
          <b>{formatNumber(optionValue)} cr</b>
        </div>
        <div>
          <span>Available</span>
          <b>{formatNumber(credits)} cr</b>
        </div>
      </div>
      <Indices indices={indices} onSelect={select} />
      <CreditSupply supply={market.creditSupply} />
      <Performance performance={performance} />
      <WeeklyMovers
        day={day}
        listings={[...assets, ...indices]}
        showInactive={showInactive}
        suspended={!!selected}
        onSelect={select}
      />
      <LiveTrades activity={market.activity} day={day} />
      {error && <Notice>{error}</Notice>}
      <div
        className='segments market-tabs'
        role='group'
        aria-label='Market view'
      >
        {['Players', 'ETFs', 'My shares', 'My options'].map(name => (
          <button
            key={name}
            aria-pressed={String(tab === name)}
            onclick={() => setTab(name)}
          >
            {name}
          </button>
        ))}
      </div>
      {tab === 'My options' ? (
        <Positions
          assets={assets}
          portfolio={optionMarket}
          onUpdate={execute}
          onBrowse={() => setTab('Players')}
        />
      ) : (
        <>
          <Listings
            key={tab}
            listings={assets}
            funds={tab === 'ETFs'}
            day={day}
            owned={tab === 'My shares'}
            showInactive={showInactive}
            setShowInactive={setShowInactive}
            onSelect={select}
          />
          {trades.length > 0 && <Trades trades={trades} />}
        </>
      )}
      {index && <IndexDetail index={index} onClose={() => setSelected()} />}
      {listing && (
        <Trade
          listing={listing}
          demandLevels={market.demandLevels}
          credits={credits}
          lastTradeId={trades[0]?.id ?? null}
          onClose={() => setSelected()}
          onUpdate={execute}
        />
      )}
    </div>
  );
};

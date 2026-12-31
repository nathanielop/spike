import { useEffect, useState } from 'endr';

import LoadingArea from '#src/components/loading-area.js';
import Listings from '#src/components/market/listings.js';
import LiveTrades from '#src/components/market/live-trades.js';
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
  const [tab, setTab] = useState('All players');
  const [showInactive, setShowInactive] = useState(false);
  const day = useMarketDay();
  const { data, error, execute } = usePave({
    skip: true,
    query: {
      market: {
        credits: {},
        demandLevels: {},
        listings: {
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
          gamePrice: {},
          holdingValue: {},
          inPlay: {},
          history: candleQuery
        },
        trades: shareTradeQuery,
        activity: shareTradeQuery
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
  const { credits, listings, trades } = market;
  const { optionMarket } = data;
  const listing = listings.find(row => row.player.id === selected);
  const shareValue = listings.reduce(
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
      <WeeklyMovers
        day={day}
        listings={listings}
        showInactive={showInactive}
        suspended={!!listing}
        onSelect={row => setSelected(row.player.id)}
      />
      <LiveTrades activity={market.activity} day={day} />
      {error && <Notice>{error}</Notice>}
      <div
        className='segments market-tabs'
        role='group'
        aria-label='Market view'
      >
        {['All players', 'My shares', 'My options'].map(name => (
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
          portfolio={optionMarket}
          onUpdate={execute}
          onBrowse={() => setTab('All players')}
        />
      ) : (
        <>
          <Listings
            listings={listings}
            day={day}
            owned={tab === 'My shares'}
            showInactive={showInactive}
            setShowInactive={setShowInactive}
            onSelect={row => setSelected(row.player.id)}
          />
          {trades.length > 0 && <Trades trades={trades} />}
        </>
      )}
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

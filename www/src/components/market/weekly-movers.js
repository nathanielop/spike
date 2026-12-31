import { useEffect, useMemo, useRef, useState } from 'endr';

import MarketIcon from '#src/components/icons/market.js';
import formatMarketChange from '#src/functions/format-market-change.js';
import formatNumber from '#src/functions/format-number.js';
import getWeeklyMovers from '#src/functions/get-weekly-movers.js';

const Quotes = ({ movers, onSelect, copy }) => (
  <div className='ticker-quotes' aria-hidden={copy ? 'true' : undefined}>
    {movers.map(({ listing, open, close, rate, change }, index) => {
      const benchmark = 'level' in listing;
      const unit = benchmark ? 'pts' : 'cr';
      const name =
        listing.player?.name ??
        (benchmark ? listing.name + ' Index' : listing.symbol + ' ETF');
      return (
        <button
          key={`${index}:${listing.symbol ?? listing.player.id}`}
          className='ticker-quote'
          tabIndex={copy ? -1 : 0}
          title={`${name} · ${formatNumber(open)} → ${formatNumber(close)} ${unit} (${formatNumber(change, { signDisplay: 'always' })} ${unit})`}
          onclick={() => onSelect(listing)}
        >
          <b className='truncate'>{name}</b>
          <span>
            {formatNumber(close)} {unit}
          </span>
          <strong data-trend={Math.sign(rate)}>
            {formatMarketChange(rate)}
          </strong>
        </button>
      );
    })}
  </div>
);

const Ticker = ({ movers, onSelect, suspended }) => {
  const viewport = useRef();
  const [width, setWidth] = useState(0);
  const [paused, setPaused] = useState(
    () => globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    const strip = viewport.current;
    const quotes = strip.firstElementChild;
    const update = () =>
      setWidth(
        quotes.offsetWidth > strip.clientWidth + 1 ? quotes.offsetWidth : 0
      );
    const observer = new globalThis.ResizeObserver(update);
    const pauseOnFocus = event => {
      if (event.target.matches(':focus-visible')) setPaused(true);
    };
    strip.addEventListener('focusin', pauseOnFocus);
    observer.observe(strip);
    observer.observe(quotes);
    update();
    return () => {
      observer.disconnect();
      strip.removeEventListener('focusin', pauseOnFocus);
    };
  }, []);
  useEffect(() => {
    if (!width || paused || hovered || suspended) return;
    const strip = viewport.current;
    let last;
    let position = strip.scrollLeft;
    let frame;
    const move = now => {
      if (last && !globalThis.document.hidden) {
        position = (position + Math.min(80, now - last) * 0.04) % width;
        strip.scrollLeft = position;
      }
      last = now;
      frame = globalThis.requestAnimationFrame(move);
    };
    frame = globalThis.requestAnimationFrame(move);
    return () => globalThis.cancelAnimationFrame(frame);
  }, [width, paused, hovered, suspended]);
  return (
    <section className='market-movers' aria-label="This week's top movers">
      <div className='ticker-heading'>
        <h2>
          <MarketIcon className='w-5' />
          This Week&apos;s Top Movers
        </h2>
        {!!width && (
          <button
            aria-label={paused ? 'Play ticker' : 'Pause ticker'}
            onclick={() => setPaused(!paused)}
          >
            <svg
              width='15'
              height='15'
              viewBox='0 0 16 16'
              fill='currentColor'
              aria-hidden='true'
            >
              <path
                d={paused ? 'M3 1L15 8L3 15Z' : 'M3 2h3v12H3zM10 2h3v12h-3z'}
              />
            </svg>
          </button>
        )}
      </div>
      <div className='ticker-window'>
        <div
          ref={viewport}
          className='ticker-strip'
          data-loop={String(!!width)}
          onpointerenter={event => {
            if (event.pointerType === 'mouse') setHovered(true);
          }}
          onpointerleave={() => setHovered(false)}
          onpointerdown={event => {
            if (event.pointerType !== 'mouse') setPaused(true);
          }}
        >
          <Quotes movers={movers} onSelect={onSelect} />
          {!!width && <Quotes movers={movers} onSelect={onSelect} copy />}
        </div>
      </div>
    </section>
  );
};

export default ({ day, listings, showInactive, ...props }) => {
  const movers = useMemo(() => {
    const start = day.startOf('week');
    return getWeeklyMovers(
      listings,
      start.toMillis(),
      start.plus({ weeks: 1 }).toMillis(),
      showInactive
    );
  }, [day, listings, showInactive]);
  return movers.length ? <Ticker movers={movers} {...props} /> : null;
};

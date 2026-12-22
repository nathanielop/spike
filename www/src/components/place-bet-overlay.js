import clsx from 'clsx';
import { useEffect, useRef, useState } from 'endr';

import BetPreview from '#src/components/bet-preview.js';
import Input from '#src/components/input.js';
import LoadingArea from '#src/components/loading-area.js';
import Notice from '#src/components/notice.js';
import UserAvatar from '#src/components/user-avatar.js';
import notificationsApi from '#src/constants/notifications.js';
import pave from '#src/constants/pave.js';
import formatNumber from '#src/functions/format-number.js';
import getBetPreview from '#src/functions/get-bet-preview.js';
import useAsync from '#src/hooks/use-async.js';
import usePave from '#src/hooks/use-pave.js';
import useRootContext from '#src/hooks/use-root-context.js';

const { document, setTimeout, clearTimeout } = globalThis;

export default ({ onClose, onPlaced, seriesId }) => {
  const { player } = useRootContext();
  const dialog = useRef();
  const [teamId, setTeamId] = useState();
  const [stake, setStake] = useState('');
  const [boost, setBoost] = useState(false);
  const [review, setReview] = useState();

  const {
    data,
    error,
    isLoading,
    execute: refresh
  } = usePave({
    query: {
      currentGrant: { id: {}, player: { id: {}, credits: {} } },
      series: {
        $: { id: seriesId },
        id: {},
        bestOf: {},
        bettingStatus: {},
        bettingLimits: {
          remainingProfit: {},
          boostAvailable: {},
          maxStake: {},
          maxProfit: {},
          boostPercent: {},
          maxBoost: {}
        },
        teams: {
          id: {},
          players: {
            id: {},
            name: {},
            avatarUrl: {},
            items: {
              item: { id: {}, type: {}, attributes: {} },
              isEquipped: {}
            }
          },
          odds: {}
        }
      }
    }
  });

  const series = data?.series;
  const limits = series?.bettingLimits;
  const isClosed = !!data && series?.bettingStatus !== 'open';
  const credits = data?.currentGrant?.player.credits ?? player.credits;
  const team = series?.teams.find(t => t.id === teamId);
  const ownTeam = series?.teams.find(t =>
    t.players.some(p => p.id === player.id)
  );
  const amount = /^\d*$/.test(stake) ? Number(stake) : NaN;
  const isBoosted = !!limits?.boostAvailable && boost;
  const preview =
    team &&
    limits &&
    getBetPreview({ amount, odds: team.odds, credits, limits, isBoosted });

  const {
    execute: placeBet,
    error: placeBetError,
    isLoading: isPlacing
  } = useAsync(async () => {
    if (!review) return;
    try {
      await pave.execute({ query: { createBet: { $: review } } });
    } catch (err) {
      setReview();
      await refresh();
      throw err;
    }
    notificationsApi.add({
      type: 'success',
      children: 'Bet placed. Track it in Bets.'
    });
    onPlaced();
    onClose();
  });

  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);

  useEffect(() => {
    if (isLoading || isClosed || isPlacing || review) return;
    const check = () => {
      if (!document.hidden) refresh();
    };
    const timer = setTimeout(check, 15000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [refresh, isLoading, isClosed, isPlacing, review]);

  return (
    <dialog
      ref={dialog}
      className='panel m-auto p-4 sm:p-6 w-[min(94vw,34rem)] max-h-[94dvh] overflow-y-auto backdrop:bg-[#101a30]/75 text-[#101a30]'
      aria-labelledby='bet-title'
      oncancel={event => {
        event.preventDefault();
        if (!isPlacing) onClose();
      }}
    >
      <div className='flex items-center justify-between gap-3 mb-3'>
        <h2 id='bet-title' className='display text-3xl'>
          {review ? 'Review bet' : 'Place bet'}
        </h2>
        <button
          className='w-9 h-9 rounded-full bg-slate-100 text-2xl'
          disabled={isPlacing}
          aria-label='Close bet'
          onclick={onClose}
        >
          ×
        </button>
      </div>
      {error && <Notice>{error}</Notice>}
      {!data && isLoading && <LoadingArea />}
      {isClosed && (
        <p className='muted'>{series?.bettingStatus ?? 'Series not found.'}</p>
      )}
      {series && limits && !isClosed && (
        <fieldset className='min-w-0 space-y-3' disabled={isPlacing}>
          {review ? (
            <div className='space-y-2'>
              <h3 className='text-lg font-bold [overflow-wrap:anywhere]'>
                {team.players.map(p => p.name).join(' & ')}
              </h3>
              <p className='text-sm'>
                Stake <strong>{formatNumber(review.amount)} cr</strong> on this
                team to win the best-of-{series.bestOf} series.
              </p>
              {review.isBoosted && (
                <p className='muted'>
                  This uses your weekly boost, even if the team loses.
                </p>
              )}
            </div>
          ) : (
            <>
              <p className='muted'>
                Pick the winner · Best of {series.bestOf}
                {ownTeam && ' · You can only back your team.'}
              </p>
              <div className='grid grid-cols-2 gap-2'>
                {series.teams.map(t => (
                  <button
                    key={t.id}
                    aria-pressed={String(teamId === t.id)}
                    disabled={!!ownTeam && ownTeam.id !== t.id}
                    className={clsx(
                      'min-w-0 border-2 rounded-xl p-3 text-left disabled:opacity-50',
                      teamId === t.id
                        ? 'border-[#101a30] bg-lime-50'
                        : 'border-slate-200 enabled:hover:border-slate-400'
                    )}
                    onclick={() => setTeamId(t.id)}
                  >
                    <div className='flex gap-2 mb-2 items-center'>
                      {t.players.map(p => (
                        <UserAvatar
                          key={p.id}
                          player={p}
                          showItems
                          resetShadow
                          className='w-8 h-8'
                        />
                      ))}
                    </div>
                    <strong className='block text-sm [overflow-wrap:anywhere]'>
                      {t.players.map(p => p.name).join(' & ')}
                    </strong>
                    <span className='block text-xs mt-1'>
                      {formatNumber(t.odds, {
                        style: 'percent',
                        maximumFractionDigits: 1
                      })}{' '}
                      win chance
                    </span>
                  </button>
                ))}
              </div>
              <div className='space-y-2'>
                <div className='flex justify-between gap-2 text-sm'>
                  <label className='font-bold' for='bet-amount'>
                    Stake
                  </label>
                  <span>{formatNumber(credits)} cr available</span>
                </div>
                <div className='flex flex-wrap gap-2'>
                  <Input
                    id='bet-amount'
                    inputmode='numeric'
                    className='flex-1 basis-40'
                    placeholder='Enter credits'
                    value={stake}
                    oninput={e =>
                      setStake(e.target.value.trim().replace(/,/g, ''))
                    }
                  />
                  <div className='flex grow divide-x border rounded-xl overflow-hidden'>
                    {[5, 10, 25, 'Max'].map(option => {
                      const value =
                        option === 'Max'
                          ? preview?.maxStake
                          : Math.ceil((credits * option) / 100);
                      return (
                        <button
                          key={option}
                          className='flex-1 px-2 min-h-11 text-sm font-semibold enabled:hover:bg-slate-50 disabled:text-slate-400'
                          disabled={
                            !value ||
                            value > (preview?.maxStake ?? limits.maxStake)
                          }
                          onclick={() => setStake(String(value))}
                        >
                          {option === 'Max' ? option : `${option}%`}
                        </button>
                      );
                    })}
                  </div>
                </div>
                {preview?.reason ? (
                  <p className='text-sm text-red-700' role='alert'>
                    {preview.reason}
                  </p>
                ) : (
                  <p className='text-xs text-slate-600'>
                    {preview
                      ? `Max stake for this pick is ${formatNumber(preview.maxStake)} cr.`
                      : 'Select a team to see your maximum stake.'}
                  </p>
                )}
              </div>
              <button
                role='switch'
                aria-checked={String(isBoosted)}
                disabled={!limits.boostAvailable}
                className='w-full flex items-center justify-between gap-3 text-left rounded-xl bg-slate-50 px-3 py-2'
                onclick={() => setBoost(!isBoosted)}
              >
                <span className='text-sm'>
                  <strong className='block'>
                    Weekly boost · +{limits.boostPercent}%
                  </strong>
                  <span className='block text-xs text-slate-600'>
                    {limits.boostAvailable
                      ? `Up to ${formatNumber(limits.maxBoost)} extra cr on a win.`
                      : 'Already used.'}{' '}
                    Resets Monday, Chicago time.
                  </span>
                </span>
                <span
                  className={clsx(
                    'flex shrink-0 w-11 h-6 p-1 rounded-full',
                    isBoosted ? 'bg-[#c2fc43] justify-end' : 'bg-slate-300'
                  )}
                >
                  <span className='w-4 h-4 bg-[#101a30] rounded-full' />
                </span>
              </button>
            </>
          )}
          <BetPreview
            amount={amount}
            preview={preview}
            remainingProfit={limits.remainingProfit}
          />
          {review ? (
            <div className='flex gap-2'>
              <button className='secondary' onclick={() => setReview()}>
                Edit
              </button>
              <button
                className='primary flex-1'
                onclick={() => placeBet()}
                disabled={isPlacing}
              >
                {isPlacing ? 'Placing bet…' : 'Confirm bet'}
              </button>
            </div>
          ) : (
            <>
              {placeBetError && <Notice>{placeBetError}</Notice>}
              <button
                className='primary w-full'
                disabled={
                  !preview?.canPlace || isLoading || !!error || isPlacing
                }
                onclick={() =>
                  setReview({
                    amount,
                    teamId,
                    isBoosted,
                    expectedProfit: preview.profit
                  })
                }
              >
                Review bet
              </button>
            </>
          )}
        </fieldset>
      )}
    </dialog>
  );
};

import { useEffect, useRef, useState } from 'endr';

import Blackjack from '#src/components/casino/blackjack.js';
import Dice from '#src/components/casino/dice.js';
import History from '#src/components/casino/history.js';
import Plinko from '#src/components/casino/plinko.js';
import Wager from '#src/components/casino/wager.js';
import ClubHeader from '#src/components/club-header.js';
import LoadingArea from '#src/components/loading-area.js';
import VictoryConfetti from '#src/components/thunder-dome/victory-confetti.js';
import pave from '#src/constants/pave.js';
import formatNumber from '#src/functions/format-number.js';
import titleize from '#src/functions/titleize.js';
import useAsync from '#src/hooks/use-async.js';
import useCasinoAudio from '#src/hooks/use-casino-audio.js';

export default () => {
  const [credits, setCredits] = useState();
  const [risk, setRisk] = useState(0);
  const [sessionNet, setSessionNet] = useState(0);
  const [game, setGame] = useState('plinko');
  const [bet, setBet] = useState('10');
  const [choice, setChoice] = useState('under');
  const [motion, setMotion] = useState(
    !globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [rolling, setRolling] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [table, setTable] = useState();
  const audio = useCasinoAudio();
  const timer = useRef();
  const mounted = useRef(true);
  const latest = table?.rounds[0];
  const hand = latest?.payout === null ? latest : null;
  const round = latest?.game === game ? latest : null;
  const net =
    round && round.payout !== null ? round.payout - round.amount : null;
  const { execute, error, isLoading } = useAsync(async action => {
    setCelebrate(false);
    const input = action
      ? {
          action,
          version: latest?.version,
          ...(!hand && { amount: Number(bet) }),
          ...(game === 'dice' && { choice, risk })
        }
      : {};
    const { casino } = await pave.executeUncached({
      query: { casino: { $: input } }
    });
    if (!mounted.current) return;
    setTable(casino);
    const result = casino.rounds[0];
    if (!action) {
      if (result?.payout === null) setGame('blackjack');
      setCredits(casino.credits);
      return;
    }
    setRolling(true);
    audio.play(game, motion);
    timer.current = globalThis.setTimeout(
      () => {
        setRolling(false);
        setCredits(casino.credits);
        if (result.payout !== null) {
          setSessionNet(net => net + result.payout - result.amount);
          audio.play(result.payout > result.amount ? 'win' : 'land');
        }
        if (result.payout > result.amount) {
          setCelebrate(true);
        }
      },
      motion ? { plinko: 1440, dice: 850, blackjack: 420 }[game] : 0
    );
  });

  const loadTable = useRef(() => execute);
  useEffect(() => {
    loadTable.current();
    return () => {
      mounted.current = false;
      globalThis.clearTimeout(timer.current);
    };
  }, []);

  const busy = isLoading || rolling;
  const games = { plinko: Plinko, blackjack: Blackjack, dice: Dice };
  const Board = games[game];
  return (
    <div className='casino-page'>
      <ClubHeader credits={credits} />
      <main className='casino wrap' data-motion={motion ? 'on' : 'off'}>
        <header className='casino-heading'>
          <h1 className='display'>Casino</h1>
          <div className='casino-session'>
            Session net{' '}
            <b>{formatNumber(sessionNet, { signDisplay: 'exceptZero' })} cr</b>
          </div>
          <div className='casino-settings'>
            {globalThis.AudioContext && (
              <>
                <button
                  aria-pressed={String(audio.music)}
                  onclick={audio.toggleMusic}
                >
                  Music
                </button>
                <button
                  aria-pressed={String(audio.effects)}
                  disabled={rolling}
                  onclick={audio.toggleEffects}
                >
                  SFX
                </button>
              </>
            )}
            <button
              aria-pressed={String(motion)}
              disabled={rolling}
              onclick={() => setMotion(!motion)}
            >
              Motion
            </button>
          </div>
        </header>
        {error && (
          <div className='casino-error' role='alert'>
            {error.message}
            <button className='secondary' onclick={() => execute()}>
              Refresh table
            </button>
          </div>
        )}
        {!table && isLoading && <LoadingArea />}
        {table && (
          <>
            <div className='casino-machine'>
              <div
                className='casino-switch'
                role='group'
                aria-label='Casino game'
              >
                {Object.keys(games).map(name => (
                  <button
                    key={name}
                    aria-pressed={String(name === game)}
                    disabled={busy || !!hand}
                    onclick={() => {
                      setGame(name);
                      setCelebrate(false);
                    }}
                  >
                    {titleize(name)}
                  </button>
                ))}
              </div>
              <div
                className='casino-stage'
                data-game={game}
                data-rolling={rolling && motion ? 'yes' : 'no'}
              >
                <div className='casino-grid' />
                <div className='casino-sign'>
                  <i aria-hidden='true'>✦</i>
                  <h2 className='display'>{titleize(game)}</h2>
                  <i aria-hidden='true'>✦</i>
                </div>
                <Board
                  key={game}
                  round={round}
                  rules={table.rules}
                  rolling={rolling && motion}
                />
                <div
                  className='casino-outcome'
                  role='status'
                  data-won={!rolling && net > 0 ? 'yes' : 'no'}
                >
                  {rolling ? (
                    'In play…'
                  ) : hand ? (
                    'Your turn · Hit or stand'
                  ) : net !== null ? (
                    <>
                      <strong>
                        {net > 0 ? 'Win' : net < 0 ? 'Loss' : 'Push'} ·{' '}
                        {formatNumber(net, { signDisplay: 'exceptZero' })} cr
                      </strong>
                      <span>
                        Bet {formatNumber(round.amount)} · Returned{' '}
                        {formatNumber(round.payout)}
                      </span>
                    </>
                  ) : game === 'plinko' ? (
                    'Land in a multiplier slot'
                  ) : game === 'dice' ? (
                    'Roll two dice'
                  ) : (
                    'Get closer to 21 than the dealer'
                  )}
                </div>
                {motion && celebrate && <VictoryConfetti />}
              </div>
              <Wager
                game={game}
                rules={table.rules}
                balance={table.credits}
                hand={hand}
                busy={busy || !!error}
                bet={bet}
                setBet={setBet}
                choice={choice}
                setChoice={setChoice}
                risk={risk}
                setRisk={setRisk}
                play={action => {
                  audio.unlock();
                  execute(action);
                }}
              />
            </div>
            {!!table.rounds.length && (
              <History
                rounds={rolling ? table.rounds.slice(1) : table.rounds}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
};

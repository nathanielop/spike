import { useRef, useState } from 'endr';

import ActiveGames from '#src/components/active-games.js';
import ClubHeader from '#src/components/club-header.js';
import Lineup from '#src/components/lineup.js';
import MatchBackdrop from '#src/components/match-backdrop.js';
import Roster from '#src/components/roster.js';
import ThunderDome from '#src/components/thunder-dome/index.js';
import MatchResult from '#src/components/thunder-dome/match-result.js';
import pave from '#src/constants/pave.js';
import shuffleLineup from '#src/functions/shuffle-lineup.js';
import useActiveGames from '#src/hooks/use-active-games.js';
import useArenaMatch from '#src/hooks/use-arena-match.js';
import useAsync from '#src/hooks/use-async.js';
import useRootContext from '#src/hooks/use-root-context.js';

export default ({ players, reload }) => {
  const { season } = useRootContext();
  const [matchDetails, setMatchDetails] = useState();
  const [selected, setSelected] = useState([]);
  const [lineup, setLineup] = useState([]);
  const [randomize, setRandomize] = useState(true);
  const [bestOf, setBestOf] = useState(3);
  const setup = useRef();
  const ready = lineup.length === 4;
  const [result, setResult] = useState();
  const feed = useActiveGames(!matchDetails);
  const openMatch = useArenaMatch(
    feed.games,
    !matchDetails && !selected.length,
    match => {
      setResult();
      setMatchDetails(match);
    }
  );

  const select = (next, random = randomize) => {
    if (next.length === 4 && !ready) {
      setup.current?.scrollIntoView({ block: 'nearest' });
    }
    setSelected(next);
    setLineup(random && next.length === 4 ? shuffleLineup(next) : next);
  };
  const toggle = player => {
    if (selected.includes(player)) select(selected.filter(p => p !== player));
    else if (!ready) select([...selected, player]);
  };
  const {
    execute: createGame,
    error,
    isLoading
  } = useAsync(async () => {
    if (!ready) return;
    const {
      createSeriesAndGame: { createdGame, createdSeries }
    } = await pave.execute({
      query: {
        createSeriesAndGame: {
          $: {
            bestOf,
            players: lineup.map(({ id }, i) => ({
              id,
              team: Math.floor(i / 2)
            }))
          },
          createdGame: { id: {} },
          createdSeries: {
            id: {},
            bestOf: {},
            teams: {
              id: {},
              players: {
                id: {},
                name: {},
                avatarUrl: { $: { size: 200 } },
                activeBounties: { id: {} },
                items: {
                  item: { id: {}, type: {}, attributes: {} },
                  isEquipped: {}
                }
              }
            }
          }
        }
      }
    });

    openMatch({ series: createdSeries, game: createdGame });
  });

  if (matchDetails) {
    return (
      <ThunderDome
        matchDetails={matchDetails}
        onFinish={outcome => {
          setResult(outcome);
          setMatchDetails();
          select([]);
          reload();
        }}
        onExit={() => {
          setMatchDetails();
          select([]);
        }}
      />
    );
  }

  if (result) {
    return <MatchResult {...result} onContinue={() => setResult()} />;
  }

  return (
    <>
      <ClubHeader />
      <main className='wrap room'>
        <div className='banner'>
          <MatchBackdrop scene='banner' />
          <div className='eyebrow'>Season {season?.season} · 2v2</div>
          <h1 className='display'>Match room</h1>
        </div>
        <ActiveGames feed={feed} onResume={openMatch} />
        <div className='room-grid'>
          <Roster
            players={players}
            selected={selected}
            toggle={p => !isLoading && toggle(p)}
          />
          <fieldset
            ref={setup}
            className='panel setup'
            data-ready={ready ? 'true' : 'false'}
            disabled={isLoading}
          >
            <div className='flex items-center justify-between'>
              <h2>
                Lineup <span>{lineup.length}/4</span>
              </h2>
              <MatchBackdrop scene='lineup' picks={lineup.length} />
              {!!selected.length && (
                <button className='subtle' onclick={() => select([])}>
                  Clear
                </button>
              )}
            </div>
            <div className='segments'>
              {[true, false].map(random => (
                <button
                  key={String(random)}
                  aria-pressed={randomize === random ? 'true' : 'false'}
                  onclick={() => {
                    if (random !== randomize) {
                      setRandomize(random);
                      select(selected, random);
                    }
                  }}
                >
                  {random ? 'Random' : 'Manual'}
                </button>
              ))}
            </div>
            {randomize && !ready ? (
              <div className='draw'>
                {[0, 1, 2, 3].map(i => (
                  <button
                    key={i}
                    disabled={!selected[i]}
                    onclick={() => toggle(selected[i])}
                  >
                    <span className='truncate'>
                      {selected[i]?.name ?? `+ Player ${i + 1}`}
                    </span>
                    {selected[i] && ' ×'}
                  </button>
                ))}
              </div>
            ) : (
              <Lineup
                key={lineup.map(p => p.id).join()}
                players={lineup}
                onChange={setLineup}
                onRemove={toggle}
              />
            )}
            {randomize &&
              (ready ? (
                <button
                  className='secondary'
                  onclick={() => setLineup(shuffleLineup(selected))}
                >
                  Reshuffle teams
                </button>
              ) : (
                <p className='muted'>Teams are drawn after the fourth pick.</p>
              ))}
            <div className='format'>
              <strong>Best of</strong>
              <div className='segments'>
                {[1, 3, 5].map(n => (
                  <button
                    key={n}
                    aria-pressed={bestOf === n ? 'true' : 'false'}
                    onclick={() => setBestOf(n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            {error && (
              <p role='alert' className='text-red-700 text-sm'>
                {error.message}
              </p>
            )}
            <button
              className='primary'
              onclick={() => createGame()}
              disabled={!ready || isLoading}
            >
              {isLoading ? 'Starting…' : 'Start match'}
            </button>
          </fieldset>
        </div>
      </main>
    </>
  );
};

import { useEffect, useRef, useState } from 'endr';

import MatchBackdrop from '#src/components/match-backdrop.js';
import Keypad from '#src/components/thunder-dome/keypad.js';
import MatchResult from '#src/components/thunder-dome/match-result.js';
import Warrior from '#src/components/thunder-dome/warrior.js';
import pave from '#src/constants/pave.js';
import useAsync from '#src/hooks/use-async.js';
import useNotification from '#src/hooks/use-notification.js';

export default ({ matchDetails, onComplete, onExit }) => {
  const { series } = matchDetails;
  const [teamA, teamB] = series.teams;
  const [results, setResults] = useState(series.games ?? []);
  const [game, setGame] = useState(matchDetails.game);
  const [keypadState, setKeypadState] = useState();
  const [win, setWin] = useState();
  const savingGame = useRef(false);

  useEffect(() => {
    if (!win || win.final) return;
    const timer = globalThis.setTimeout(() => setWin(), 3000);
    return () => globalThis.clearTimeout(timer);
  }, [win]);

  const {
    execute: completeGame,
    error: completeGameError,
    isLoading: saving
  } = useAsync(async ({ winningTeam, losingTeam }) => {
    if (savingGame.current) return;
    savingGame.current = true;
    try {
      const { completeGame } = await pave.execute({
        query: {
          completeGame: {
            $: {
              id: game.id,
              losingTeamId: losingTeam.id,
              losingTeamScore: losingTeam.score,
              winningTeamId: winningTeam.id,
              winningTeamScore: winningTeam.score
            },
            createdGame: { id: {} },
            series: {
              $: { id: series.id },
              id: {},
              completedAt: {},
              games: { id: {}, winningTeamId: {} }
            }
          }
        }
      });

      setResults(completeGame.series.games);
      setWin({
        gameId: game.id,
        teamNumber: winningTeam.id === teamA.id ? 1 : 2,
        gameScore: `${winningTeam.score}–${losingTeam.score}`,
        final: !!completeGame.series.completedAt
      });
      if (!completeGame.series.completedAt) setGame(completeGame.createdGame);
    } finally {
      savingGame.current = false;
    }
  });
  useNotification(completeGameError);

  const {
    execute: cancelGame,
    error: cancelGameError,
    isLoading: cancelGameIsLoading
  } = useAsync(async () => {
    if (!globalThis.confirm('Cancel this match for everyone?')) return;
    await pave.execute({ query: { deleteGame: { $: { id: game.id } } } });
    onExit();
  });
  useNotification(cancelGameError);
  const busy = saving || cancelGameIsLoading;
  const wins = series.teams.map(
    team => results.filter(g => g.winningTeamId === team.id).length
  );
  if (win?.final) {
    const index = win.teamNumber - 1;
    return (
      <MatchResult
        team={series.teams[index]}
        teamNumber={win.teamNumber}
        score={`${wins[index]}–${wins[1 - index]}`}
        gameScore={win.gameScore}
        onContinue={() => {
          onComplete();
          onExit();
        }}
      />
    );
  }

  return (
    <main className='scoreboard'>
      <div className='score-toolbar'>
        <button onclick={onExit} disabled={busy}>
          ← Match room
        </button>
        <span>Best of {series.bestOf}</span>
        <button onclick={cancelGame} disabled={busy}>
          Cancel match
        </button>
      </div>
      <div className='score-teams'>
        <MatchBackdrop scene='score' paused={!!keypadState} />
        {series.teams.map((team, i) => (
          <button
            key={team.id}
            disabled={busy}
            onclick={() => {
              setWin();
              setKeypadState({
                winningTeam: team,
                losingTeam: i ? teamA : teamB
              });
            }}
          >
            <h1 className='display'>Team {i + 1}</h1>
            <strong
              key={wins[i]}
              className={
                win?.teamNumber === i + 1 ? 'match-increment' : undefined
              }
            >
              {wins[i]}
            </strong>
            <div className='warriors'>
              {team.players.map(player => (
                <Warrior key={player.id} profile={player} />
              ))}
            </div>
          </button>
        ))}
        {win && (
          <div className='match-round' key={win.gameId} role='status'>
            <span>
              Team {win.teamNumber} wins game {wins[0] + wins[1]}
            </span>
            <strong>{win.gameScore}</strong>
          </div>
        )}
      </div>
      <p>
        {saving ? 'Saving score…' : 'Select the winning team to enter scores'}
      </p>
      {keypadState && (
        <Keypad
          onComplete={score => {
            completeGame(score);
            setKeypadState();
          }}
          onClose={() => setKeypadState()}
          state={keypadState}
        />
      )}
    </main>
  );
};

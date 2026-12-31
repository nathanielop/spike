import { useCallback, useEffect, useMemo, useRef, useState } from 'endr';

import MatchBackdrop from '#src/components/match-backdrop.js';
import MatchRecords from '#src/components/match-records.js';
import Keypad from '#src/components/thunder-dome/keypad.js';
import Warrior from '#src/components/thunder-dome/warrior.js';
import pave from '#src/constants/pave.js';
import teamCourt from '#src/functions/team-court.js';
import useAsync from '#src/hooks/use-async.js';
import useGameUpdates from '#src/hooks/use-game-updates.js';
import useNotification from '#src/hooks/use-notification.js';

export default ({ matchDetails, onFinish, onExit }) => {
  const { series } = matchDetails;
  const [teamA, teamB] = series.teams;
  const [results, setResults] = useState(series.games ?? []);
  const [game, setGame] = useState(matchDetails.game);
  const [keypadState, setKeypadState] = useState();
  const [win, setWin] = useState();
  const savingGame = useRef(false);

  useEffect(() => {
    if (!win) return;
    const timer = globalThis.setTimeout(() => setWin(), 3000);
    return () => globalThis.clearTimeout(timer);
  }, [win]);

  const scores = useMemo(
    () => ({
      $: { id: series.id },
      id: {},
      completedAt: {},
      games: {
        id: {},
        completedAt: {},
        winningTeamId: {},
        winningTeamScore: {},
        losingTeamScore: {}
      }
    }),
    [series.id]
  );
  const updateScore = useCallback(
    ({ games, completedAt }) => {
      const next = games.find(g => !g.completedAt);
      if (next?.id === game.id) return;
      const latest = games
        .filter(g => g.completedAt)
        .sort(
          (a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt)
        )[0];
      if (!latest) return onExit();
      const teamNumber = latest.winningTeamId === teamA.id ? 1 : 2;
      const gameScore = `${latest.winningTeamScore}–${latest.losingTeamScore}`;
      if (completedAt) {
        const wins = games.filter(
          g => g.winningTeamId === latest.winningTeamId
        ).length;
        if (wins <= series.bestOf / 2) return onExit();
        onFinish({
          team: series.teams[teamNumber - 1],
          teamNumber,
          score: `${wins}–${games.length - wins}`,
          gameScore
        });
        return;
      }
      if (!next) return;
      setResults(games);
      setWin({ gameId: latest.id, teamNumber, gameScore });
      setGame(next);
    },
    [game.id, teamA.id, onExit, onFinish, series, setGame, setResults, setWin]
  );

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
            series: scores
          }
        }
      });
      updateScore(completeGame.series);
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
  const refresh = useCallback(
    async isCurrent => {
      try {
        const { series: current } = await pave.execute({
          query: { series: scores }
        });
        if (isCurrent() && !savingGame.current && current) updateScore(current);
      } catch {
        return;
      }
    },
    [scores, updateScore]
  );
  useGameUpdates(refresh, !busy && !keypadState);
  const wins = series.teams.map(
    team => results.filter(g => g.winningTeamId === team.id).length
  );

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
      <MatchRecords series={series} />
      <div className='score-teams'>
        <MatchBackdrop
          scene='score'
          courts={series.teams.map(teamCourt)}
          paused={!!keypadState}
        />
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
              key={`wins-${wins[i]}`}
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

import { useState } from 'endr';

import Keypad from '#src/components/thunder-dome/keypad.js';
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

  const {
    execute: completeGame,
    error: completeGameError,
    isLoading: saving
  } = useAsync(async ({ winningTeam, losingTeam }) => {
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
          series: { $: { id: series.id }, id: {}, completedAt: {} }
        }
      }
    });

    if (completeGame.series.completedAt) {
      onComplete();
      onExit();
    } else {
      setResults([...results, { winningTeamId: winningTeam.id }]);
      setGame(completeGame.createdGame);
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
        {series.teams.map((team, i) => (
          <button
            key={team.id}
            disabled={busy}
            onclick={() =>
              setKeypadState({
                winningTeam: team,
                losingTeam: i ? teamA : teamB
              })
            }
          >
            <h1 className='display'>Team {i + 1}</h1>
            <strong>
              {results.filter(g => g.winningTeamId === team.id).length}
            </strong>
            <div className='warriors'>
              {team.players.map(player => (
                <Warrior key={player.id} profile={player} />
              ))}
            </div>
          </button>
        ))}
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

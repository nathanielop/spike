import { useEffect, useRef } from 'endr';

import MatchBackdrop from '#src/components/match-backdrop.js';
import VictoryConfetti from '#src/components/thunder-dome/victory-confetti.js';
import UserAvatar from '#src/components/user-avatar.js';
import teamCourt from '#src/functions/team-court.js';

export default ({ team, teamNumber, score, gameScore, onContinue }) => {
  const next = useRef();
  const finished = useRef(false);
  const proceed = () => {
    if (finished.current) return;
    finished.current = true;
    onContinue();
  };
  useEffect(() => {
    const button = next.current;
    button.focus({ preventScroll: true });
    const finish = event => {
      if (event.key === 'Escape' && !event.repeat) button.click();
    };
    globalThis.document.addEventListener('keydown', finish);
    return () => globalThis.document.removeEventListener('keydown', finish);
  }, []);

  return (
    <main className='match-result' data-court={teamCourt(team)}>
      <MatchBackdrop scene='victory' />
      <VictoryConfetti />
      <div className='match-podium'>
        <div className='match-cup' aria-hidden='true'>
          <img src='/match/trophy.svg' alt='' />
        </div>
        <div className='eyebrow'>Series winners</div>
        <h1 className='display'>Team {teamNumber}</h1>
        <div className='match-champions'>
          {team.players.map(player => (
            <div key={player.id}>
              <UserAvatar
                className='match-portrait'
                textClassName='text-3xl'
                player={player}
                resetShadow
                showItems
              />
              <strong>{player.name}</strong>
            </div>
          ))}
        </div>
        <div className='match-final' role='status'>
          <span>Series score</span>
          <strong>{score}</strong>
          <span>Final game · {gameScore}</span>
        </div>
        <button className='primary' ref={next} onclick={proceed}>
          Continue <span aria-hidden='true'>→</span>
        </button>
      </div>
    </main>
  );
};

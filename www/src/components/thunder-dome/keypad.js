import clsx from 'clsx';
import { useState } from 'endr';

export default ({ onComplete, onClose, state }) => {
  const [score, setScore] = useState(state);
  const [input, setInput] = useState('');
  const mode = score.winningTeam.score ? 'loser' : 'winner';
  const difference = score.winningTeam.score - Number(input);
  const valid =
    mode === 'winner'
      ? Number(input) >= 11
      : score.winningTeam.score === 11
        ? difference >= 2
        : difference === 2;
  const players = (mode === 'loser' ? score.losingTeam : score.winningTeam)
    .players;
  return (
    <div
      role='dialog'
      aria-modal='true'
      aria-labelledby='score-title'
      className={clsx(
        'fixed inset-0 flex p-4 overflow-auto bg-gray-900 bg-opacity-70 z-50',
        mode === 'winner' ? 'animate-slideInLeft' : 'animate-slideInUp'
      )}
    >
      <div className='score-pad relative bg-white p-5 rounded-2xl shadow-lg w-full max-w-md m-auto text-slate-900'>
        <button
          onclick={onClose}
          aria-label='Close score entry'
          className='absolute w-12 h-12 top-1 right-1 text-4xl'
        >
          &times;
        </button>
        <div className='muted px-8'>
          {mode === 'winner'
            ? 'Winner · 11 points or more'
            : score.winningTeam.score === 11
              ? 'Opponent · 9 points or fewer'
              : `Opponent · Enter ${score.winningTeam.score - 2} for a two-point margin`}
        </div>
        <h2
          id='score-title'
          className='text-xl font-bold mb-3 px-6 [overflow-wrap:anywhere]'
        >
          {players.map(({ name }) => name).join(' & ')}&apos;s score
        </h2>
        <div className='text-center text-4xl tabular-nums font-bold p-2 bg-slate-100 mb-3 rounded-lg'>
          {input}&zwnj;
        </div>
        <div className='grid grid-cols-3 gap-2'>
          {Array.from({ length: 9 }, (_, i) => i).map(num => (
            <button
              key={num + 1}
              className='bg-slate-100 text-2xl p-3 rounded-lg hover:bg-slate-200 transition'
              onclick={() => setInput(input + (num + 1))}
            >
              {num + 1}
            </button>
          ))}
        </div>
        <div className='w-full flex justify-center py-2 gap-2'>
          <button
            className='w-full bg-slate-100 text-2xl p-3 rounded-lg hover:bg-slate-200 transition'
            onclick={() => setInput(input + 0)}
          >
            0
          </button>
          <button
            className='bg-slate-200 text-2xl p-3 rounded-lg hover:bg-slate-300 transition'
            aria-label='Delete last digit'
            onclick={() => setInput(input.slice(0, -1))}
          >
            ←
          </button>
        </div>
        <button
          className='primary w-full'
          disabled={!input || !valid}
          onclick={() => {
            if (mode === 'loser') {
              onComplete({
                ...score,
                losingTeam: { ...score.losingTeam, score: parseInt(input) }
              });
            } else {
              setScore({
                ...score,
                winningTeam: { ...score.winningTeam, score: parseInt(input) }
              });
              setInput('');
            }
          }}
        >
          {mode === 'winner' ? 'Next →' : 'Save score'}
        </button>
      </div>
    </div>
  );
};

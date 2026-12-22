import clsx from 'clsx';
import { useState } from 'endr';

export default ({ onComplete, onClose, state }) => {
  const [score, setScore] = useState(state);
  const [input, setInput] = useState('');
  const mode = score.winningTeam.score ? 'loser' : 'winner';
  const players = (mode === 'loser' ? score.losingTeam : score.winningTeam)
    .players;
  return (
    <div
      className={clsx(
        'fixed inset-0 flex p-4 overflow-auto bg-gray-900 bg-opacity-70 z-50',
        mode === 'winner' ? 'animate-slideInLeft' : 'animate-slideInUp'
      )}
    >
      <div className='relative bg-white p-6 rounded-2xl shadow-lg w-full max-w-md m-auto text-slate-900'>
        <button
          onclick={onClose}
          className='absolute px-3 py-1 top-0 right-0 text-4xl'
        >
          &times;
        </button>
        <div className='muted'>
          {mode === 'winner'
            ? 'Winner · 11 points or more'
            : 'Opponent · win by at least two'}
        </div>
        <h2 className='text-xl font-semibold mb-4 pr-7'>
          {players.map(({ name }) => name).join(' & ')}&apos;s score
        </h2>
        <div className='text-center text-3xl p-4 bg-gray-100 mb-4 rounded-md'>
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
        <div className='w-full flex justify-center py-2 space-x-2'>
          <button
            key={0}
            className='w-full bg-slate-100 text-2xl p-3 rounded-lg hover:bg-slate-200 transition'
            onclick={() => setInput(input + 0)}
          >
            0
          </button>
          <button
            className='bg-slate-200 text-2xl p-3 rounded-lg hover:bg-slate-300 transition'
            onclick={() => setInput(input.slice(0, -1))}
          >
            ←
          </button>
        </div>
        <button
          className='primary w-full'
          disabled={!input || (mode === 'winner' && Number(input) < 11)}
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

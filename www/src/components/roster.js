import { useState } from 'endr';

import Input from '#src/components/input.js';
import UserAvatar from '#src/components/user-avatar.js';
import titleize from '#src/functions/titleize.js';

export default ({ players, selected, toggle }) => {
  const [term, setTerm] = useState('');
  const matches = players
    .filter(p =>
      [p.name, p.nickname].some(value =>
        value?.toLowerCase().includes(term.trim().toLowerCase())
      )
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <section className='roster min-w-0'>
      <div className='roster-title'>
        <h2>
          Players <span>{matches.length}</span>
        </h2>
        <Input
          type='search'
          aria-label='Search players'
          placeholder='Search players'
          value={term}
          oninput={event => setTerm(event.target.value)}
        />
      </div>
      <div className='player-grid'>
        {matches.map(p => {
          const { wins, losses, rank, winStreak, lossStreak } = p.rosterRecord;
          const index = selected.findIndex(s => s.id === p.id);
          return (
            <button
              key={p.id}
              className='player-card'
              aria-pressed={index >= 0 ? 'true' : 'false'}
              onclick={() => toggle(p)}
              disabled={index < 0 && selected.length === 4}
            >
              {index >= 0 && <span className='selection'>{index + 1}</span>}
              <UserAvatar
                player={p}
                showItems
                resetShadow
                className='roster-photo'
                textClassName='text-lg'
              />
              <strong className='truncate w-full'>{p.name}</strong>
              <span className='record'>
                {rank ? titleize(rank) : 'Unranked'} · {wins}–{losses}
                {Math.max(winStreak, lossStreak) >= 2 && (
                  <strong
                    className='streak'
                    data-winning={winStreak > 0 ? 'true' : 'false'}
                  >
                    {winStreak ? 'W' : 'L'}
                    {winStreak || lossStreak}
                  </strong>
                )}
              </span>
            </button>
          );
        })}
      </div>
      {!matches.length && (
        <p className='muted py-8 text-center'>
          {term
            ? 'No players found. Try another name.'
            : 'No active players yet.'}
        </p>
      )}
    </section>
  );
};

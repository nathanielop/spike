import { useState } from 'endr';

import UserAvatar from '#src/components/user-avatar.js';

export default ({ players, onChange, onRemove }) => {
  const [swapId, setSwapId] = useState();
  const swap = player => {
    if (!swapId) return setSwapId(player.id);
    const other = players.find(p => p.id === swapId);
    if (other) {
      onChange(
        players.map(p => (p === player ? other : p === other ? player : p))
      );
    }
    setSwapId();
  };
  return (
    <>
      <div className='lineup'>
        {[0, 1].map(team => (
          <div key={team} className='team'>
            <h3>Team {team + 1}</h3>
            {[0, 1].map(i => {
              const player = players[team * 2 + i];
              return player ? (
                <div className='slot' key={player.id}>
                  <button
                    className='pick'
                    aria-pressed={swapId === player.id ? 'true' : 'false'}
                    disabled={players.length < 4}
                    onclick={() => swap(player)}
                  >
                    <UserAvatar
                      player={player}
                      showItems
                      resetShadow
                      className='w-8 h-8 shrink-0'
                    />
                    <span className='truncate'>{player.name}</span>
                  </button>
                  <button
                    aria-label={`Remove ${player.name}`}
                    onclick={() => onRemove(player)}
                  >
                    ×
                  </button>
                </div>
              ) : (
                <div className='slot empty' key={i}>
                  + <span>Player {team * 2 + i + 1}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {players.length === 4 && (
        <p className='muted' role='status'>
          {swapId
            ? 'Choose another player to swap, or tap again to cancel.'
            : 'Tap two names above to swap players.'}
        </p>
      )}
    </>
  );
};

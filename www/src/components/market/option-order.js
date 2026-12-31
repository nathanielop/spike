import { useState } from 'endr';

import OptionChain from '#src/components/market/option-chain.js';

export default ({ player, trade }) => {
  const [games, setGames] = useState(5);
  const [strategy, setStrategy] = useState('call');
  const [selling, setSelling] = useState(false);
  if (!player.isActive) {
    return <p className='muted'>Inactive · Closing trades only</p>;
  }
  return (
    <fieldset disabled={trade.isLoading}>
      <OptionChain
        key={games}
        player={player}
        games={games}
        setGames={setGames}
        strategy={strategy}
        setStrategy={setStrategy}
        selling={selling}
        setSelling={setSelling}
        trade={trade}
      />
    </fieldset>
  );
};

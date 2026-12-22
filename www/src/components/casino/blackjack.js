import Hand from '#src/components/casino/hand.js';

export default ({ round }) => (
  <div className='casino-blackjack'>
    <Hand
      label='Dealer'
      cards={round?.dealer}
      total={round?.dealerTotal}
      hidden={round?.payout === null}
    />
    <span>Blackjack pays 3 to 2</span>
    <Hand label='You' cards={round?.cards} total={round?.total} />
  </div>
);

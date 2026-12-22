import DiceRisk from '#src/components/casino/dice-risk.js';
import Input from '#src/components/input.js';
import formatNumber from '#src/functions/format-number.js';

export default ({
  game,
  rules,
  balance,
  hand,
  busy,
  bet,
  setBet,
  choice,
  setChoice,
  risk,
  setRisk,
  play
}) => {
  const amount = Number(bet);
  const valid =
    Number.isInteger(amount) &&
    amount >= rules.min &&
    amount <= rules.max &&
    amount % rules.step === 0;
  return (
    <fieldset className='casino-controls' disabled={busy}>
      {game === 'dice' && (
        <DiceRisk
          rules={rules}
          amount={valid ? amount : 0}
          choice={choice}
          setChoice={setChoice}
          risk={risk}
          setRisk={setRisk}
        />
      )}
      <label className='casino-amount'>
        <span>Bet amount</span>
        <Input
          type='number'
          min={rules.min}
          max={rules.max}
          step={rules.step}
          value={hand?.amount ?? bet}
          disabled={!!hand}
          oninput={e => setBet(e.target.value)}
        />
        <b>cr</b>
      </label>
      {!hand && (
        <div className='casino-quick'>
          {[10, 50, 100, 500].map(value => (
            <button
              key={value}
              disabled={value > balance}
              aria-pressed={String(value === amount)}
              onclick={() => setBet(String(value))}
            >
              {value}
            </button>
          ))}
        </div>
      )}
      {hand ? (
        <div className='casino-actions'>
          <button className='primary' onclick={() => play('hit')}>
            Hit
          </button>
          <button className='secondary' onclick={() => play('stand')}>
            Stand
          </button>
        </div>
      ) : (
        <button
          className='primary'
          disabled={!valid || amount > balance}
          onclick={() => play(game)}
        >
          {game === 'plinko'
            ? 'Drop ball'
            : game === 'dice'
              ? 'Roll dice'
              : 'Deal cards'}
        </button>
      )}
      {!hand && (!valid || amount > balance) && (
        <p role='alert'>
          {!valid ? 'Enter 10 to 1,000 in steps of 10.' : 'Not enough credits.'}
        </p>
      )}
      <div className='casino-odds'>
        <p>
          {game === 'plinko'
            ? 'Eight bounces, each equally likely to go left or right. The slot multiplier includes your stake.'
            : game === 'dice'
              ? 'Choose a total for two dice. Moving the slider narrows the winning range and increases the return. Exactly 7 has a fixed payout. Returns include your stake.'
              : 'Hit or stand. Dealer stands on all 17s. Blackjack pays 3 to 2, other wins pay even money. Ties return your bet. Each card is drawn independently.'}
        </p>
        <span>
          {rules.min}–{formatNumber(rules.max)} cr · Steps of {rules.step}
        </span>
      </div>
    </fieldset>
  );
};

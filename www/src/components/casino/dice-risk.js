import formatNumber from '#src/functions/format-number.js';

export default ({ rules, choice, setChoice, risk, setRisk, amount }) => {
  const fixed = choice === 'seven';
  const multiplier = fixed ? rules.seven : rules.dice[risk];
  const wins = fixed ? 6 : ((5 - risk) * (6 - risk)) / 2;
  return (
    <div className='dice-risk'>
      <div
        className='casino-choices'
        role='group'
        aria-label='Pick a dice total'
      >
        {Object.entries({
          under: `Under ${7 - risk}`,
          seven: 'Exactly 7',
          over: `Over ${7 + risk}`
        }).map(([key, label]) => (
          <button
            key={key}
            aria-pressed={String(choice === key)}
            onclick={() => setChoice(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {!fixed && (
        <label>
          <span>Lower risk</span>
          <span>Higher risk</span>
          <input
            aria-label='Dice risk'
            aria-valuetext={`${wins} out of 36 outcomes win, ${multiplier} times your bet`}
            type='range'
            min='0'
            max={rules.dice.length - 1}
            step='1'
            value={risk}
            oninput={e => setRisk(Number(e.target.value))}
          />
        </label>
      )}
      <div className='dice-quote'>
        <span>
          Win chance<strong>{((wins / 36) * 100).toFixed(2)}%</strong>
        </span>
        <span>
          Multiplier<strong>{multiplier}×</strong>
        </span>
        <span>
          Return
          <strong>
            {amount
              ? formatNumber(Math.round(amount * multiplier)) + ' cr'
              : '—'}
          </strong>
        </span>
      </div>
    </div>
  );
};

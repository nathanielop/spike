const pips = [
  [4],
  [0, 8],
  [0, 4, 8],
  [0, 2, 6, 8],
  [0, 2, 4, 6, 8],
  [0, 2, 3, 5, 6, 8]
];

export default ({ round, rolling }) => (
  <div className='casino-dice'>
    <div>
      {(round?.dice ?? [5, 2]).map((value, i) => (
        <div className='casino-die' key={i} aria-label={`Die showing ${value}`}>
          {Array.from({ length: 9 }, (_, j) => (
            <i key={j} className={pips[value - 1].includes(j) ? 'pip' : ''} />
          ))}
        </div>
      ))}
    </div>
    <strong className='display'>
      {rolling
        ? 'Rolling…'
        : round
          ? `Total · ${round.dice[0] + round.dice[1]}`
          : 'Pick your total'}
    </strong>
  </div>
);

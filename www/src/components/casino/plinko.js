import { useEffect, useRef } from 'endr';

export default ({ round, rolling, rules }) => {
  const ball = useRef();
  useEffect(() => {
    if (!rolling) return;
    let x = 225;
    const frames = [{ transform: 'translate(225px, 12px)' }];
    for (const [row, right] of round.path.entries()) {
      const dx = right ? 23 : -23;
      const y = 12 + row * 29;
      frames.push(
        { transform: `translate(${x + dx * 0.45}px, ${y - 5}px)` },
        { transform: `translate(${x + dx * 0.79}px, ${y + 6}px)` },
        { transform: `translate(${x + dx}px, ${y + 29}px)` }
      );
      x += dx;
    }
    const animation = ball.current.animate(frames, { duration: 1440 });
    return () => animation.cancel();
  }, [rolling, round]);

  return (
    <svg
      class='plinko'
      viewBox='0 0 450 298'
      role='img'
      aria-label='Eight rows of pegs with nine payout slots'
    >
      {Array.from({ length: 8 }, (_, row) =>
        Array.from({ length: row + 1 }, (_, i) => (
          <circle
            key={row * 10 + i}
            cx={225 + (2 * i - row) * 23}
            cy={25 + row * 29}
            r='4.6'
            fill='#fff'
          />
        ))
      )}
      {rolling &&
        round.path.map((_, row) => (
          <circle
            key={`bounce-${row}`}
            class='peg-impact'
            cx={
              225 +
              (round.path.slice(0, row).reduce((sum, right) => sum + right, 0) *
                2 -
                row) *
                23
            }
            cy={25 + row * 29}
            r='5'
            fill='none'
            stroke='#b8fcff'
            stroke-width='1.5'
            style={{ animationDelay: `${row * 180}ms` }}
          />
        ))}
      {rules.plinko.map((value, i) => (
        <g
          key={`slot-${i}`}
          transform={`translate(${20 + i * 46} 258)`}
          class={round?.slot === i && !rolling ? 'landed' : ''}
        >
          <rect
            width='42'
            height='31'
            rx='6'
            fill={
              ['#ff7699', '#ffad65', '#ffe56c', '#5ce1fc', '#ab9bff'][
                Math.min(i, 8 - i)
              ]
            }
          />
          <text x='21' y='20' text-anchor='middle'>
            {value}×
          </text>
        </g>
      ))}
      <g
        ref={ball}
        transform={
          round ? `translate(${41 + round.slot * 46} 244)` : 'translate(225 12)'
        }
      >
        <circle class='plinko-ball' r='8' fill='#d6ff39' />
        <circle cx='-2' cy='-3' r='2.5' fill='white' />
      </g>
    </svg>
  );
};

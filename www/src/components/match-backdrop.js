import { useEffect, useRef } from 'endr';

const { document, IntersectionObserver } = globalThis;

export default ({ scene, courts, picks = 0, paused = false }) => {
  const art = useRef();

  useEffect(() => {
    const element = art.current;
    let visible = true;
    const update = () => {
      element.dataset.paused = String(paused || !visible || document.hidden);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(element);
    document.addEventListener('visibilitychange', update);
    update();
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, [paused]);

  return (
    <div ref={art} className='match-art' data-scene={scene} aria-hidden='true'>
      {scene === 'lineup' ? (
        <svg viewBox='0 0 128 62' fill='none'>
          <ellipse
            cx='64'
            cy='31'
            rx='60'
            ry='27'
            stroke='#c6d1e3'
            stroke-dasharray='4 4'
            stroke-width='2'
          />
          <circle
            cx='64'
            cy='31'
            r='16'
            fill='#e9eef9'
            stroke='#8699bc'
            stroke-width='2'
          />
          <path
            d='M51 24l25 14m-14-22v30M51 39l25-16M50 31h28'
            stroke='#acb9d4'
            stroke-width='2'
          />
          {[
            [29, 17],
            [29, 45],
            [99, 17],
            [99, 45]
          ].map(([cx, cy], i) => (
            <circle
              class='match-marker'
              key={`marker-${i}`}
              data-picked={String(i < picks)}
              cx={cx}
              cy={cy}
              r='8'
              stroke-width='3'
            />
          ))}
          {picks === 4 && (
            <circle class='match-pass' cx='64' cy='31' r='5' stroke-width='2' />
          )}
        </svg>
      ) : (
        <>
          {courts ? (
            courts.map((court, i) => (
              <div className='team-court' key={i} data-court={court} />
            ))
          ) : (
            <div className='match-stands' />
          )}
          <div className='match-lights' />
          <div className='match-lights match-lights-right' />
          {scene !== 'victory' && (
            <svg class='match-rally' viewBox='0 0 560 238' fill='none'>
              <ellipse
                cx='280'
                cy='202'
                rx='164'
                ry='26'
                fill='#03132a'
                opacity='.55'
              />
              <ellipse
                cx='280'
                cy='194'
                rx='199'
                ry='37'
                stroke='#c6ecff'
                stroke-width='1.5'
                stroke-dasharray='18 10'
                opacity='.55'
              />
              <g class='match-board'>
                <image
                  href='/match/board.svg'
                  x='120'
                  y='97'
                  width='320'
                  height='132'
                />
                <ellipse
                  cx='280'
                  cy='143'
                  rx='144'
                  ry='38'
                  stroke='currentColor'
                  stroke-width='9'
                />
                <ellipse
                  cx='280'
                  cy='142'
                  rx='144'
                  ry='38'
                  stroke='#05122b'
                  stroke-width='11'
                  stroke-dasharray='10 116'
                  stroke-dashoffset='6'
                />
              </g>
              <g class='match-contact'>
                <path
                  d='M270 145l-58-28 31 27-58 6 67 7-20 12 49-11 41 9-16-14 65-11-51-4 24-21-45 26z'
                  fill='currentColor'
                />
                <path
                  d='M201 126l-22-15m158 8 23-18m-55 9 9-20'
                  stroke='white'
                  stroke-width='5'
                  stroke-linecap='round'
                />
              </g>
              <g transform='translate(280 128)'>
                <g class='match-traverse'>
                  <ellipse
                    class='match-shadow'
                    cy='76'
                    rx='31'
                    ry='6'
                    fill='#0b1937'
                  />
                  <g class='match-rise'>
                    <g class='match-trail'>
                      <path
                        d='M-14-10l-73 5 72 2-38 5 47 5z'
                        fill='currentColor'
                        opacity='.72'
                      />
                      <path d='M-36 9l-78 7 81-2z' fill='white' opacity='.85' />
                    </g>
                    <g class='match-ball'>
                      <circle
                        r='24'
                        fill='currentColor'
                        stroke='#081830'
                        stroke-width='4'
                      />
                      <image
                        href='/match/seams.svg'
                        x='-24'
                        y='-24'
                        width='48'
                        height='48'
                      />
                    </g>
                  </g>
                </g>
              </g>
            </svg>
          )}
        </>
      )}
    </div>
  );
};

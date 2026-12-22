import { useEffect, useRef } from 'endr';

export default () => {
  const canvas = useRef();
  useEffect(() => {
    const motion = globalThis.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches) return;
    const surface = canvas.current;
    const ctx = surface.getContext('2d');
    if (!ctx) return;

    const { clientWidth: width, clientHeight: height } = surface;
    const scale = Math.min(globalThis.devicePixelRatio || 1, 2);
    surface.width = width * scale;
    surface.height = height * scale;
    ctx.scale(scale, scale);
    const accent = globalThis
      .getComputedStyle(surface)
      .getPropertyValue('--court-accent')
      .trim();
    const colors = [accent || '#c2fc43', '#ffe090', '#67ddff', '#fff7de'];
    const pieces = Array.from(
      { length: width < 600 ? 68 : 132 },
      (_, index) => ({
        right: index % 2 === 0,
        color: colors[Math.floor(Math.random() * colors.length)],
        delay: 0.36 + Math.random() * 0.2,
        range: width * (0.08 + Math.random() * 0.6),
        lift: height * (1.15 + Math.random() * 0.65),
        spin: (Math.random() - 0.5) * 18,
        length: 7 + Math.random() * 11,
        phase: Math.random() * 2 * Math.PI
      })
    );

    let frame;
    const start = globalThis.performance.now();
    const draw = now => {
      const elapsed = (now - start) / 1000;
      ctx.clearRect(0, 0, width, height);
      if (motion.matches || elapsed >= 3) return;
      for (const piece of pieces) {
        const time = elapsed - piece.delay;
        if (time < 0) continue;
        const y = height * (0.83 + 0.85 * time * time) - piece.lift * time;
        if (y > height + 20) continue;
        const angle = piece.phase + piece.spin * time;
        const x =
          piece.range * (1 - Math.exp(-1.8 * time)) + Math.sin(angle) * 8;
        ctx.save();
        ctx.translate(piece.right ? width - x : x, y);
        ctx.rotate(angle);
        ctx.fillStyle = piece.color;
        ctx.fillRect(
          -piece.length / 2,
          -2,
          piece.length,
          5 * Math.cos(1.5 * angle)
        );
        ctx.restore();
      }
      frame = globalThis.requestAnimationFrame(draw);
    };
    frame = globalThis.requestAnimationFrame(draw);
    return () => globalThis.cancelAnimationFrame(frame);
  }, []);

  return (
    <canvas
      ref={canvas}
      aria-hidden='true'
      className='absolute inset-0 h-full w-full pointer-events-none'
      style={{ zIndex: -1 }}
    />
  );
};

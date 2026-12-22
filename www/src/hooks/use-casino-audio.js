import { useEffect, useRef, useState } from 'endr';

const tone = (context, midi, offset, length, volume, wave = 'sine') => {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const start = context.currentTime + offset;
  oscillator.type = wave;
  oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + length);
};

export default () => {
  const context = useRef();
  const [music, setMusic] = useState(false);
  const [effects, setEffects] = useState(!!globalThis.AudioContext);
  const enable = () => {
    context.current ??= new globalThis.AudioContext();
    context.current.resume();
  };
  useEffect(() => {
    const visibility = () => {
      if (globalThis.document.hidden) context.current?.suspend();
      else context.current?.resume();
    };
    globalThis.document.addEventListener('visibilitychange', visibility);
    return () => {
      globalThis.document.removeEventListener('visibilitychange', visibility);
      context.current?.close();
    };
  }, []);
  useEffect(() => {
    if (!music) return;
    let beat = 0;
    const play = () => {
      const audio = context.current;
      if (audio.state !== 'running') return;
      const root = [45, 41, 48, 43][Math.floor(beat / 8) % 4];
      const third = root === 45 ? 3 : 4;
      const note = [12, 19, 12 + third, 24, 19, 12 + third, 26, 19][beat % 8];
      if (beat % 2 === 0) tone(audio, root, 0, 0.38, 0.073, 'triangle');
      tone(audio, root + note, 0, 0.23, 0.023, 'triangle');
      beat++;
    };
    play();
    const timer = globalThis.setInterval(play, 175);
    return () => globalThis.clearInterval(timer);
  }, [music]);
  return {
    music,
    effects,
    unlock: () => {
      if (effects || music) enable();
    },
    toggleMusic: () => {
      if (!music) enable();
      setMusic(!music);
    },
    toggleEffects: () => {
      if (!effects) {
        enable();
        tone(context.current, 76, 0, 0.18, 0.08);
      }
      setEffects(!effects);
    },
    play: (cue, motion) => {
      if (!effects || context.current?.state !== 'running') return;
      if (cue === 'plinko' && motion) {
        for (let i = 0; i < 8; i++) {
          tone(context.current, 70 + (i % 3) * 2, i * 0.18, 0.08, 0.045);
        }
        return;
      }
      if (cue === 'land') {
        tone(context.current, 47, 0, 0.14, 0.06, 'triangle');
        return;
      }
      const notes =
        cue === 'win'
          ? [72, 76, 79, 84, 88]
          : cue === 'dice'
            ? [55, 52, 60]
            : [67, 72];
      notes.forEach((note, i) =>
        tone(
          context.current,
          note,
          i * 0.085,
          cue === 'win' ? 0.38 : 0.09,
          0.07
        )
      );
    }
  };
};

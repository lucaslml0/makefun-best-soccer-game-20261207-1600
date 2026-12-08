// Synthesised sound: every effect is built from oscillators and filtered noise,
// so the game ships no audio files. The context is created on the first user
// gesture (browsers block sound before one); until then every call is a no-op.

export function createAudio() {
  let ctx = null;
  let enabled = true;
  let crowd = null;

  function context() {
    if (!enabled) return null;
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) {
          enabled = false;
          return null;
        }
        ctx = new AC();
      } catch {
        enabled = false;
        return null;
      }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  /** Warm up the context from a user gesture. */
  function unlock() {
    context();
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ac = context();
    if (!ac) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo && slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  function noise(dur, gain, filterFreq, type) {
    const ac = context();
    if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = type ?? 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(filter).connect(g).connect(ac.destination);
    src.start();
  }

  return {
    unlock,
    /** Mute everything (the M key toggles it in the game). */
    toggleMute() {
      enabled = !enabled;
      return enabled;
    },
    /** The thump of a boot on the ball. */
    kick(power) {
      tone(150 + power * 60, 0.12, 'sine', 0.25 + power * 0.2, 55);
      noise(0.06, 0.12, 900, 'lowpass');
    },
    /** A short referee blast; `times` repeats it. */
    whistle(times) {
      for (let i = 0; i < times; i += 1) {
        setTimeout(() => tone(2350, 0.28, 'square', 0.06), i * 320);
        setTimeout(() => noise(0.28, 0.05, 2600, 'highpass'), i * 320);
      }
    },
    /** The crowd rising after a goal: noise that swells, then fades. */
    cheer() {
      noise(1.8, 0.3, 700, 'bandpass');
      setTimeout(() => noise(1.4, 0.2, 900, 'bandpass'), 250);
    },
    /** A low goal horn: two detuned saws. */
    horn() {
      tone(196, 0.9, 'sawtooth', 0.12);
      tone(147, 0.9, 'sawtooth', 0.1);
    },
    /** A soft click for menu presses. */
    click() {
      tone(880, 0.05, 'triangle', 0.08);
    },
    /** A low ambient crowd bed while play runs (very quiet). */
    startCrowd() {
      if (crowd || !context()) return;
      const ac = ctx;
      const len = ac.sampleRate * 2;
      const buffer = ac.createBuffer(1, len, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * 0.5;
      const src = ac.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const g = ac.createGain();
      g.gain.value = 0.018;
      src.connect(filter).connect(g).connect(ac.destination);
      src.start();
      crowd = { src, g };
    },
  };
}

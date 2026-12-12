// Lydeffekter laget med Web Audio, så vi slipper lydfiler.
// Nettlesere krever et trykk før lyd kan spilles, derfor unlockAudio().

let ctx = null;

export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    // iOS låses opp av å spille en tom lyd i selve trykket.
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(1, 1, 22050);
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    ctx = null;
  }
}

function tone(freq, dur = 0.12, { type = 'sine', vol = 0.18, delay = 0, slide = 0 } = {}) {
  if (!ctx || ctx.state !== 'running') return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.03);
}

export const sfx = {
  tap: () => tone(700, 0.05, { type: 'triangle', vol: 0.12 }),
  tick: () => tone(880, 0.09, { type: 'square', vol: 0.07 }),
  pop: () => tone(380, 0.08, { type: 'sine', vol: 0.16, slide: 520 }),
  bonk: () => tone(140, 0.13, { type: 'square', vol: 0.13, slide: -70 }),
  note: (freq) => tone(freq, 0.32, { type: 'triangle', vol: 0.17 }),
  good() {
    tone(660, 0.08, { type: 'triangle' });
    tone(990, 0.16, { type: 'triangle', delay: 0.07 });
  },
  go() {
    tone(523, 0.14, { type: 'square', vol: 0.1 });
    tone(784, 0.4, { type: 'square', vol: 0.12, delay: 0.13 });
  },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, { type: 'triangle', delay: i * 0.09 }));
  },
  fail() {
    tone(240, 0.26, { type: 'sawtooth', vol: 0.1, slide: -120 });
    tone(160, 0.42, { type: 'sawtooth', vol: 0.09, delay: 0.2, slide: -90 });
  },
  // Lyst «pling» når ledelsen skifter.
  ding() {
    tone(1319, 0.12, { type: 'sine', vol: 0.2 });
    tone(1760, 0.3, { type: 'sine', vol: 0.18, delay: 0.1 });
  },
  fanfare() {
    const notes = [523, 523, 523, 659, 784, 659, 784, 1047];
    const at = [0, 0.14, 0.28, 0.42, 0.62, 0.82, 0.96, 1.16];
    notes.forEach((f, i) => tone(f, i === notes.length - 1 ? 0.8 : 0.16, { type: 'square', vol: 0.09, delay: at[i] }));
  },
};

export function vibrate(pattern) {
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch {
    // Ikke støttet (f.eks. iPhone) – helt greit.
  }
}

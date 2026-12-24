/**
 * WHAT A CROWD SOUNDS LIKE, made from nothing. A voice is a buzz pushed through the resonances of a
 * mouth: a dozen of them, out of tune and out of time with each other, played into an empty stadium,
 * is a crowd. Vowels are formant frequencies, and a chant is vowels in rhythm.
 *
 * Every sound is `fn(A, t, strength)`: `A` is { ctx, out, noise }, so a test can render one to a
 * buffer and measure it. Nothing here knows what the sound is for.
 */

/** The first three formants of each vowel. */
const V = { oo: [320, 800, 2300], oh: [470, 880, 2500], ah: [720, 1200, 2600], ae: [700, 1700, 2600], eh: [560, 1800, 2550], ee: [300, 2200, 2950], ih: [410, 1950, 2600], uh: [620, 1190, 2450] };

/** The bowl itself: two seconds of everything coming back at you. */
export function makeBowl(ctx, seconds = 1.7) {
  const n = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let low = 0;
    for (let i = 0; i < n; i++) {
      low += (Math.random() * 2 - 1 - low) * 0.32;
      d[i] = low * Math.exp((-4.2 * i) / n);
    }
  }
  const dry = ctx.createGain();
  const wet = ctx.createConvolver();
  wet.buffer = buf;
  const mix = ctx.createGain();
  mix.gain.value = 0.55;
  const out = ctx.createGain();
  dry.connect(out);
  dry.connect(wet).connect(mix).connect(out);
  return { in: dry, out };
}

const rnd = (a, b) => a + Math.random() * (b - a);

/** An envelope on a fresh gain node: up over `a`, held, down over `r`. */
function env(ctx, t, peak, a, hold, r) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setValueAtTime(peak, t + a + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + r);
  return g;
}

/**
 * `n` people making one vowel, or sliding from one to another.
 * o: from, to (vowels), len, n, vol, bend (pitch at the end, as a ratio), loose (seconds of raggedness),
 * air (how much of it is breath), high (how far up they push it).
 */
function voices(A, t, o) {
  const { ctx } = A;
  const { from, to = from, len, n = 12, vol = 0.1, bend = 1, loose = 0.05, air = 0.5, high = 1 } = o;
  const mouth = ctx.createGain();
  const lips = ctx.createGain();
  lips.gain.value = 1;
  [[1, 6], [0.62, 9], [0.3, 11]].forEach(([g, q], i) => {
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q * 0.55;
    f.frequency.setValueAtTime(V[from][i], t);
    f.frequency.linearRampToValueAtTime(V[to][i], t + len * 0.6);
    const k = ctx.createGain();
    k.gain.value = g;
    mouth.connect(f).connect(k).connect(lips);
  });
  lips.connect(A.out);
  for (let i = 0; i < n; i++) {
    const at = t + rnd(0, loose);
    const e = env(ctx, at, (vol * 2.4) / Math.sqrt(n), Math.min(0.09, len * 0.25) + loose * 0.4, len * 0.45, len * 0.5);
    const s = ctx.createOscillator();
    s.type = 'sawtooth';
    // Men and women and a few kids.
    const f0 = (i % 5 < 3 ? rnd(105, 170) : rnd(195, 285)) * high;
    s.frequency.setValueAtTime(f0 * rnd(0.94, 1), at);
    s.frequency.linearRampToValueAtTime(f0 * rnd(1, 1.05), at + len * 0.3);
    s.frequency.linearRampToValueAtTime(f0 * bend * rnd(0.96, 1.04), at + len);
    s.connect(e).connect(mouth);
    s.start(at);
    s.stop(at + len * 1.3 + 0.3);
  }
  const hiss = ctx.createBufferSource();
  hiss.buffer = A.noise;
  hiss.loop = true;
  const e = env(ctx, t, vol * air * 3.2, 0.06 + loose, len * 0.45, len * 0.6);
  hiss.connect(e).connect(mouth);
  hiss.start(t, rnd(0, 1));
  hiss.stop(t + len * 1.4 + 0.5 + loose);
}

/** A burst of noise: an S, a clap, a boot on a bleacher. */
function burst(A, t, type, freq, q, vol, len) {
  const { ctx } = A;
  const s = ctx.createBufferSource();
  s.buffer = A.noise;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const e = env(ctx, t, vol, 0.004, len * 0.2, len);
  s.connect(f).connect(e).connect(A.out);
  s.start(t, rnd(0, 1.5));
  s.stop(t + len * 1.4 + 0.1);
}

/** Forty thousand people never clap at exactly the same moment. */
function claps(A, t, vol, n = 7) { for (let i = 0; i < n; i++) burst(A, t + rnd(0, 0.045), 'bandpass', rnd(900, 2100), 1.1, vol / Math.sqrt(n) * 2, 0.07); }

function thump(A, t, vol) {
  const { ctx } = A;
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(92, t);
  o.frequency.exponentialRampToValueAtTime(44, t + 0.16);
  const e = env(ctx, t, vol, 0.006, 0.03, 0.26);
  o.connect(e).connect(A.out);
  o.start(t);
  o.stop(t + 0.4);
  burst(A, t, 'lowpass', 240, 0.6, vol * 0.8, 0.16);
}

function whistles(A, t, n, vol) {
  const { ctx } = A;
  for (let i = 0; i < n; i++) {
    const at = t + rnd(0.1, 1.5);
    const o = ctx.createOscillator();
    const f = rnd(1700, 2700);
    o.frequency.setValueAtTime(f, at);
    o.frequency.linearRampToValueAtTime(f * 1.35, at + 0.14);
    o.frequency.linearRampToValueAtTime(f * 0.8, at + 0.34);
    const e = env(ctx, at, vol, 0.03, 0.18, 0.14);
    o.connect(e).connect(A.out);
    o.start(at);
    o.stop(at + 0.5);
  }
}

function tone(A, t, freq, len, vol, partials, type = 'sine') {
  const { ctx } = A;
  for (const [k, g] of partials) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq * k;
    const e = env(ctx, t, vol * g, 0.02, len * 0.75, len * 0.25);
    o.connect(e).connect(A.out);
    o.start(t);
    o.stop(t + len * 1.05 + 0.1);
  }
}

/** Written for this game, a couple of bars each: note numbers above the root, and how long. */
const RIFFS = [
  [[0, 1], [4, 1], [7, 1], [4, 1], [9, 2], [7, 1], [12, 3]],
  [[7, 1], [7, 1], [5, 1], [7, 1], [10, 2], [12, 3]],
  [[0, 1], [0, 1], [3, 1], [5, 2], [3, 1], [5, 1], [7, 3]],
  [[12, 1], [9, 1], [7, 1], [9, 1], [5, 1], [7, 2], [12, 3]],
];
let riff = 0;

export const CROWD_SOUNDS = {
  cheer(A, t, k = 1) {
    voices(A, t, { from: 'oo', to: 'ae', len: 1.1 + 1.5 * k, n: 14, vol: 0.05 + 0.07 * k, bend: 1.12, loose: 0.22, air: 0.95, high: 1.45 });
    voices(A, t + 0.12, { from: 'eh', to: 'ah', len: 0.9 + 1.3 * k, n: 12, vol: 0.04 + 0.06 * k, bend: 0.9, loose: 0.3, air: 0.7, high: 1.15 });
    if (k > 0.4) whistles(A, t, Math.round(1 + 4 * k), 0.012 + 0.01 * k);
    if (k > 0.5) for (let i = 0; i < 16; i++) claps(A, t + 0.5 + i * rnd(0.09, 0.13), 0.02 * k, 3);
  },
  /** The other side's corner, a long way off. */
  farcheer(A, t, k = 1) { voices(A, t + 0.25, { from: 'oo', to: 'ae', len: 1.6, n: 7, vol: 0.022 * k, bend: 1.1, loose: 0.25, air: 0.8, high: 1.5 }); },
  clap(A, t, k = 1) { for (let i = 0; i < 9; i++) claps(A, t + i * rnd(0.1, 0.15), 0.08 * k + 0.03, 4); },
  groan(A, t, k = 1) { voices(A, t, { from: 'oh', to: 'oo', len: 1 + 0.7 * k, n: 14, vol: 0.05 + 0.07 * k, bend: 0.72, loose: 0.14, air: 0.5, high: 1.05 }); },
  boo(A, t, k = 1) {
    voices(A, t, { from: 'oo', len: 1.9 + 0.8 * k, n: 16, vol: 0.05 + 0.07 * k, bend: 0.88, loose: 0.55, air: 0.28, high: 0.92 });
    voices(A, t + 0.7, { from: 'oo', len: 1.8, n: 10, vol: 0.035 + 0.05 * k, bend: 0.85, loose: 0.6, air: 0.25, high: 1.02 });
  },
  /** DE-FENSE, clap clap. */
  defense(A, t, k = 1) {
    for (let i = 0; i < 3; i++) {
      const at = t + i * 2;
      thump(A, at, 0.1 * k);
      voices(A, at, { from: 'ee', len: 0.46, vol: 0.13 * k, air: 0.35, high: 1.1 });
      voices(A, at + 0.56, { from: 'eh', len: 0.36, vol: 0.13 * k, bend: 0.92, air: 0.35, high: 1.02 });
      burst(A, at + 0.92, 'highpass', 4600, 0.5, 0.035 * k, 0.12);
      claps(A, at + 1.24, 0.07 * k);
      claps(A, at + 1.56, 0.07 * k);
    }
  },
  /** LET'S GO, and five claps. */
  letsgo(A, t, k = 1) {
    for (let i = 0; i < 2; i++) {
      const at = t + i * 2.5;
      voices(A, at, { from: 'eh', len: 0.24, vol: 0.12 * k, air: 0.35, high: 1.05 });
      burst(A, at + 0.26, 'highpass', 4600, 0.5, 0.03 * k, 0.09);
      voices(A, at + 0.38, { from: 'oh', to: 'oo', len: 0.5, vol: 0.13 * k, bend: 0.95, air: 0.3, high: 1.18 });
      for (const c of [1, 1.3, 1.6, 1.78, 1.96]) claps(A, at + c, 0.07 * k);
    }
  },
  stomp(A, t, k = 1) {
    for (let i = 0; i < 4; i++) {
      const at = t + i * 1.5;
      for (const b of [0, 0.25, 0.75]) thump(A, at + b, 0.2 * k);
      claps(A, at + 0.5, 0.08 * k);
      claps(A, at + 1, 0.09 * k);
      claps(A, at + 1.18, 0.06 * k);
    }
  },
  /** Two syllables that a family crowd should not be chanting. */
  rude(A, t, k = 1) {
    for (let i = 0; i < 3; i++) {
      const at = t + 2.2 + i * 1.3;
      thump(A, at, 0.08 * k);
      voices(A, at, { from: 'uh', to: 'oh', len: 0.4, vol: 0.13 * k, air: 0.3 });
      burst(A, at + 0.46, 'bandpass', 3100, 0.8, 0.05 * k, 0.13);
      voices(A, at + 0.6, { from: 'ih', len: 0.3, vol: 0.13 * k, bend: 0.9, air: 0.3, high: 0.95 });
    }
  },
  /** Everybody has an arm around somebody. */
  sing(A, t, k = 1) {
    [[0, 0.7], [4, 0.35], [2, 0.35], [0, 0.7], [-3, 0.7], [0, 0.7], [4, 0.35], [5, 0.35], [4, 0.7], [2, 1.2]].reduce((at, [note, len]) => {
      const p = 2 ** (note / 12);
      voices(A, at, { from: 'oh', len: len * 0.92, n: 12, vol: 0.085 * k, loose: 0.07, air: 0.3, high: 1.05 * p });
      return at + len;
    }, t + 0.8);
  },
  horn(A, t, k = 1) { for (const f of [87, 110, 131, 174]) tone(A, t, f, 1.1 + 0.9 * k, 0.035 * k, [[1, 1], [1.006, 0.8], [2, 0.3]], 'sawtooth'); },
  organ(A, t, k = 1) {
    const notes = RIFFS[riff++ % RIFFS.length];
    const root = 261.6 * 2 ** (Math.floor(rnd(0, 5)) / 12);
    notes.reduce((at, [n, beats]) => {
      const len = beats * 0.15;
      tone(A, at, root * 2 ** (n / 12), len * 0.92, 0.03 * k, [[1, 1], [2, 0.6], [3, 0.35], [4, 0.25], [0.5, 0.5]]);
      return at + len;
    }, t + 2.4);
  },
};

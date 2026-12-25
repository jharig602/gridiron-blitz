import { makeBowl, CROWD_SOUNDS } from './crowdvoice.js';

/**
 * Everything is synthesized with the Web Audio API. There are no audio files in this project
 * and there never will be — no downloads, no asset pipeline.
 *
 * Browsers refuse to start an AudioContext without a user gesture, so every entry point is a
 * no-op until unlock() runs on the first keypress or click. Silence is the correct failure
 * mode; audio must never throw into the game loop.
 */

let ctx = null;
let master = null;
let crowdGain = null;
let crowdBase = 0.05;
let noiseBuf = null;
let ready = false;
let crowdTone = null;
let crowdAt = 0.3;
let muted = false;

function makeNoise(seconds = 2) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

export function unlock() {
  if (ready) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    noiseBuf = makeNoise();
    startCrowd();
    ready = true;
    if (pendingSky) setWeather(...pendingSky);
  } catch {
    ctx = null;
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

/** What a sound module needs to make a noise of its own, or null when there is to be none. */
let bowl = null;
let crowdVol = 1;
export function crowdOut() {
  if (!ready || muted || !crowdVol) return null;
  if (!bowl) { bowl = makeBowl(ctx); bowl.out.connect(master); }
  bowl.out.gain.setTargetAtTime(crowdVol * (ducked ? 0.55 : 1), ctx.currentTime, 0.15);
  return { ctx, out: bowl.in, noise: noiseBuf, t: ctx.currentTime + 0.02 };
}
let ducked = false;
/** Somebody in the booth is talking: the stadium leans back a little. */
export function duckCrowd(on) {
  if (on === ducked) return;
  ducked = on;
  if (bowl) bowl.out.gain.setTargetAtTime(crowdVol * (on ? 0.55 : 1), ctx.currentTime, 0.2);
}
/** 0 is an empty stadium. From the settings. */
export function setCrowdVolume(v) { crowdVol = v; if (bowl) bowl.out.gain.setTargetAtTime(v, ctx.currentTime, 0.1); setCrowdLevel(crowdAt); }

/** Play one of crowdvoice.js's sounds by name. */
export function crowdSound(name, strength = 1) {
  const A = crowdOut();
  if (A) CROWD_SOUNDS[name](A, A.t, strength);
}

/** A low, breathing bed of filtered noise. Never the focus — it just fills the silence. */
function startCrowd() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 620;
  bp.Q.value = 0.7;

  crowdGain = ctx.createGain();
  crowdGain.gain.value = crowdBase;

  // Slow wobble so the bed doesn't sit perfectly static.
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = 0.13;
  lfoGain.gain.value = 0.02;
  lfo.connect(lfoGain).connect(crowdGain.gain);
  lfo.start();

  crowdTone = bp;
  src.connect(bp).connect(crowdGain).connect(master);
  src.start();
}

/** Crowd reaction — a quick swell that decays back to the bed. */
export function swell(amount = 1) {
  if (!ready || muted || !crowdGain) return;
  const t = ctx.currentTime;
  const peak = crowdBase + 0.16 * Math.min(amount, 1.6);
  crowdGain.gain.cancelScheduledValues(t);
  crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
  crowdGain.gain.linearRampToValueAtTime(peak, t + 0.07);
  crowdGain.gain.exponentialRampToValueAtTime(Math.max(crowdBase, 0.001), t + 1.3);
}

/**
 * Contact. Two layers: a noise crack for the pads and a pitch-dropping sine for the weight.
 * `force` is the hit force from hits.js; it drives volume, pitch, and length together, which is
 * what makes a big hit read as bigger rather than just louder.
 */
export function thud(force = 1) {
  if (!ready || muted) return;
  const t = ctx.currentTime;
  const f = Math.min(force / 15, 1.6);

  // pad crack
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(2400 + 1800 * f, t);
  lp.frequency.exponentialRampToValueAtTime(220, t + 0.13);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.32 + 0.4 * f, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1 + 0.16 * f);
  src.connect(lp).connect(g).connect(master);
  src.start(t);
  src.stop(t + 0.4);

  // body weight
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150 + 40 * f, t);
  osc.frequency.exponentialRampToValueAtTime(38, t + 0.16 + 0.1 * f);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0.0001, t);
  og.gain.exponentialRampToValueAtTime(0.3 + 0.45 * f, t + 0.01);
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.22 + 0.18 * f);
  osc.connect(og).connect(master);
  osc.start(t);
  osc.stop(t + 0.6);

  if (force > 10) swell(f);
}

/** A filtered noise sweep. Turbo sweeps up; the spin sweeps down so they're distinguishable. */
export function whoosh(from = 360, to = 1700, vol = 0.12, len = 0.24) {
  if (!ready || muted) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 3.5;
  bp.frequency.setValueAtTime(from, t);
  bp.frequency.exponentialRampToValueAtTime(to, t + len * 0.9);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(bp).connect(g).connect(master);
  src.start(t);
  src.stop(t + len + 0.2);
}

/** Spin: a downward sweep plus a low swell, so it doesn't sound like a second turbo. */
export function spinSfx() {
  if (!ready || muted) return;
  whoosh(1500, 420, 0.14, 0.34);
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(300, t);
  osc.frequency.exponentialRampToValueAtTime(140, t + 0.3);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.11, t + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + 0.4);
}

/** Short blip for UI and milestone events (first down, reset). */
export function blip(freq = 660, len = 0.09, vol = 0.18) {
  if (!ready || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.setValueAtTime(freq, t);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + len + 0.05);
}

/**
 * Referee whistle. A real whistle is a ~3kHz tone torn up by the pea rattling inside it, so
 * this is two slightly detuned oscillators under a fast tremolo, plus a breath of noise —
 * a clean sine just sounds like a test tone.
 */
export function whistle(long = false) {
  if (!ready || muted) return;
  const t = ctx.currentTime;
  const len = long ? 0.75 : 0.34;

  const bus = ctx.createGain();
  bus.gain.setValueAtTime(0.0001, t);
  bus.gain.exponentialRampToValueAtTime(0.2, t + 0.02);
  bus.gain.setValueAtTime(0.2, t + len - 0.08);
  bus.gain.exponentialRampToValueAtTime(0.0001, t + len);
  bus.connect(master);

  // The pea: fast amplitude wobble.
  const trem = ctx.createGain();
  trem.gain.value = 1;
  const lfo = ctx.createOscillator();
  const lfoAmt = ctx.createGain();
  lfo.frequency.value = 42;
  lfoAmt.gain.value = 0.45;
  lfo.connect(lfoAmt).connect(trem.gain);
  lfo.start(t);
  lfo.stop(t + len + 0.05);
  trem.connect(bus);

  for (const [f, g] of [[3180, 0.6], [3260, 0.4], [4720, 0.14]]) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f * 0.985, t);
    o.frequency.linearRampToValueAtTime(f, t + 0.05);
    const og = ctx.createGain();
    og.gain.value = g;
    o.connect(og).connect(trem);
    o.start(t);
    o.stop(t + len + 0.05);
  }

  // Breath.
  const air = ctx.createBufferSource();
  air.buffer = noiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 3400;
  bp.Q.value = 2.2;
  const ag = ctx.createGain();
  ag.gain.value = 0.07;
  air.connect(bp).connect(ag).connect(bus);
  air.start(t);
  air.stop(t + len + 0.05);
}

/**
 * Sustained crowd intensity, 0..1. Drives the baseline the swells sit on top of, so a tight
 * fourth quarter is audibly louder than a blowout.
 */
export function setCrowdLevel(v) {
  crowdAt = v;
  crowdBase = (0.02 + clamp01(v) ** 1.4 * 0.15) * crowdVol + 0.0005;
  if (!ready || !crowdGain) return;
  const t = ctx.currentTime;
  crowdGain.gain.cancelScheduledValues(t);
  crowdGain.gain.setTargetAtTime(crowdBase, t, 0.45);
  // Loud is not only more of it: people start yelling, and it gets brighter.
  crowdTone?.frequency.setTargetAtTime((480 + clamp01(v) * 620) * hush, t, 0.5);
}

/** A team is chosen: a drum the size of a building, and one low chord with grit in it that opens and dies away. */
export function slam() {
  if (!ready || muted) return;
  const t = ctx.currentTime;
  // Into the room and round the empty stands.
  const room = crowdOut();
  const bus = ctx.createGain();
  bus.gain.value = 0.56;           // everything lands on the same instant: any more and it clips
  bus.connect(master);
  if (room) bus.connect(room.out);
  const send = (node) => node.connect(bus);
  const down = (from, to, vol, len) => {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + len * 0.4);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.setTargetAtTime(0.0001, t + 0.05, len / 4);
    send(o.connect(g));
    o.start(t);
    o.stop(t + len + 0.3);
  };
  down(130, 41, 0.8, 1.9);
  down(260, 82, 0.3, 0.4);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const hit = ctx.createBiquadFilter();
  hit.type = 'lowpass';
  hit.frequency.setValueAtTime(3200, t);
  hit.frequency.exponentialRampToValueAtTime(160, t + 0.5);
  const hg = ctx.createGain();
  hg.gain.setValueAtTime(0.34, t);
  hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
  send(src.connect(hit).connect(hg));
  src.start(t);
  src.stop(t + 0.8);

  // Kept under the voice, which starts a moment later.
  const grit = ctx.createWaveShaper();
  grit.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh(((i - 128) / 128) * 4));
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(260, t);
  lp.frequency.linearRampToValueAtTime(1300, t + 0.16);
  lp.frequency.exponentialRampToValueAtTime(240, t + 2.4);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.2, t + 0.03);
  g.gain.setTargetAtTime(0.07, t + 0.1, 0.2);
  g.gain.setTargetAtTime(0.0001, t + 1.3, 0.45);
  send(grit.connect(lp).connect(g));
  for (const [f, d] of [[55, -5], [55, 6], [82.4, 3], [110, -3]]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.detune.value = d;
    const v = ctx.createGain();
    v.gain.value = 0.25;
    o.connect(v).connect(grit);
    o.start(t);
    o.stop(t + 3.2);
  }
}

/** The network theme: eight notes of brass over a drum, for a game somebody made a graphic for. */
export function fanfare() {
  if (!ready || muted) return;
  const t0 = ctx.currentTime + 0.05;
  const notes = [[0, 196, 0.3], [0.32, 196, 0.12], [0.48, 196, 0.12], [0.64, 262, 0.5], [1.2, 233, 0.26], [1.5, 262, 0.26], [1.8, 294, 0.3], [2.12, 392, 1.5]];
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(700, t0);
  lp.frequency.linearRampToValueAtTime(2600, t0 + 2.3);
  const bus = ctx.createGain();
  bus.gain.value = 0.11;
  lp.connect(bus).connect(master);
  for (const [at, f, len] of notes) {
    for (const [k, d] of [[1, -4], [1, 5], [1.5, 0], [0.5, 0]]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f * k;
      o.detune.value = d;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0 + at);
      g.gain.linearRampToValueAtTime(k === 1 ? 0.5 : 0.24, t0 + at + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
      o.connect(g).connect(lp);
      o.start(t0 + at);
      o.stop(t0 + at + len + 0.05);
    }
  }
  for (const at of [0, 0.64, 1.2, 1.8, 2.12]) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(130, t0 + at);
    o.frequency.exponentialRampToValueAtTime(48, t0 + at + 0.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.3, t0 + at);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 0.32);
    o.connect(g).connect(master);
    o.start(t0 + at);
    o.stop(t0 + at + 0.35);
  }
}

/** A long roar for touchdowns and turnovers — bigger and slower than a hit swell. */
export function roar(amount = 1) {
  if (!ready || muted || !crowdGain) return;
  const t = ctx.currentTime;
  const peak = crowdBase + 0.3 * Math.min(amount, 1.5);
  crowdGain.gain.cancelScheduledValues(t);
  crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
  crowdGain.gain.linearRampToValueAtTime(peak, t + 0.25);
  crowdGain.gain.exponentialRampToValueAtTime(Math.max(crowdBase, 0.001), t + 3.4);
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

let skyBed = null;
let hush = 1;                // snow on the ground, and on ten thousand hats, swallows the top of a crowd
/**
 * Rain, or wind over the rim of the bowl. Three layers that `weatherNow` keeps moving: the hiss of the
 * drops, the drumming of a downpour on ten thousand seats, and the wind.
 */
export function setWeather(kind, amount = 0, wind = 1, glass = false) {
  hush = kind === 'snow' && !glass ? 0.7 : 1;
  if (skyBed) { for (const n of skyBed.nodes) { try { n.stop(); } catch { /* it had already ended */ } } skyBed = null; }
  if (!ready) { pendingSky = [kind, amount, wind, glass]; return; }
  pendingSky = null;
  if (kind === 'dome' || (kind !== 'rain' && kind !== 'snow' && wind < 1.2)) return;
  // Heard from under a glass roof it is all drumming and no hiss, and a good way off.
  let bus = master;
  if (glass) {
    const dull = ctx.createBiquadFilter();
    dull.type = 'lowpass';
    dull.frequency.value = 520;
    const less = ctx.createGain();
    less.gain.value = 0.5;
    dull.connect(less).connect(master);
    bus = dull;
  }
  const layer = (type, freq, q) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    src.connect(f).connect(g).connect(bus);
    src.start(0, Math.random());
    return { src, f, g };
  };
  const rain = kind === 'rain';
  skyBed = { kind, wind: layer('bandpass', 320, 2.4), hiss: rain ? layer('highpass', 2700, 0.3) : null, drum: rain ? layer('bandpass', 620, 0.5) : null, whistle: layer('bandpass', 1100, 16), drip: rain ? layer('bandpass', 2100, 9) : null };
  skyBed.nodes = [skyBed.wind, skyBed.hiss, skyBed.drum, skyBed.whistle, skyBed.drip].filter(Boolean).map((l) => l.src);
  weatherNow(amount, 0, wind);
}

/** How hard it is coming down and blowing this second. */
export function weatherNow(amount, gust, wind = 1) {
  if (!skyBed) return;
  const t = ctx.currentTime;
  const to = (p, v, tc = 0.5) => p.setTargetAtTime(v, t, tc);
  const falling = skyBed.kind === 'snow' ? amount : 0;
  to(skyBed.wind.g.gain, 0.012 * wind + 0.02 * falling + 0.07 * gust);
  to(skyBed.wind.f.frequency, 260 + 330 * gust + 60 * Math.sin(t * 0.7));
  // A real gust finds the edge of the roof and sings on it.
  to(skyBed.whistle.g.gain, 0.0001 + 0.05 * Math.max(0, gust - 0.35) * wind, 0.9);
  to(skyBed.whistle.f.frequency, 760 + 720 * gust + 90 * Math.sin(t * 1.3), 0.7);
  // As it lets up you hear it running off things: single fat drops.
  if (skyBed.drip) { to(skyBed.drip.g.gain, Math.random() < 0.6 ? 0.03 * (1 - amount) : 0.0001, 0.03); skyBed.drip.f.frequency.setValueAtTime(1500 + Math.random() * 1500, t); }
  if (skyBed.hiss) to(skyBed.hiss.g.gain, (0.008 + 0.034 * amount) * (1 + 0.6 * gust));
  if (skyBed.drum) to(skyBed.drum.g.gain, 0.045 * amount * amount * (1 + 0.8 * gust));
}

/** The floodlights: one heavy switch after another round the rim, and a hum that settles. */
export function lampsOn() {
  if (!ready || muted) return;
  const t = ctx.currentTime + 0.02;
  for (let i = 0; i < 5; i++) {
    const at = t + i * 0.62;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(92 - i * 5, at);
    o.frequency.exponentialRampToValueAtTime(38, at + 0.12);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.1, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
    o.connect(g).connect(master);
    o.start(at);
    o.stop(at + 0.35);
  }
  for (const [f, v] of [[120, 0.016], [240, 0.008]]) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 7);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 7.2);
  }
}

/** Thunder: a crack if it is close, then a long roll going away. */
export function thunder(k = 1) {
  if (!ready || muted) return;
  if (!bowl) { bowl = makeBowl(ctx); bowl.out.connect(master); }
  const t = ctx.currentTime + 0.01;
  const roll = (at, len, freq, vol) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(freq, at);
    f.frequency.exponentialRampToValueAtTime(Math.max(50, freq * 0.3), at + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    src.connect(f).connect(g).connect(master);
    src.start(at, Math.random());
    src.stop(at + len + 0.1);
  };
  if (k > 0.7) roll(t, 0.35, 5200, 0.16 * k);
  roll(t + 0.03, 2.2, 420, 0.5 * k);
  // It rumbles on, off one cloud and then the next.
  let at = t + 0.4;
  for (let i = 0; i < 5; i++) { roll(at, 1.1 + Math.random() * 1.2, 190 + Math.random() * 120, (0.34 - i * 0.05) * (0.4 + 0.6 * k)); at += 0.35 + Math.random() * 0.5; }
}
let pendingSky = null;

export function setMuted(v) {
  muted = v;
  if (master) master.gain.value = v ? 0 : 0.55;
}

export function isMuted() {
  return muted;
}

export function isReady() {
  return ready;
}

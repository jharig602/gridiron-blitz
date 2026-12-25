/**
 * HOW THE BOOTH SOUNDS. Takes a written line and says it the way a person would, with nothing but
 * the voices already installed on the machine — no network, no recordings, same rule as always.
 *
 * Three things make a system voice sound like a man reading a card, and each has a fix here:
 *  - written English. Nobody says "he does not have it". `natural()` contracts it, and lets Rex
 *    slur a little; the caption shows the same words, so ear and eye agree.
 *  - one flat run. A line is performed in BREATHS: a sentence each, with its own speed and pitch.
 *    A shout goes up and hurries, a question lifts, an aside drops.
 *  - too much pitch bending. The engines sound mangled when pushed far, so the two men are told
 *    apart by voice and pace first and by pitch only a little.
 */

const NOT = { is: 'isn\'t', are: 'aren\'t', was: 'wasn\'t', were: 'weren\'t', do: 'don\'t', does: 'doesn\'t', did: 'didn\'t', has: 'hasn\'t', have: 'haven\'t', had: 'hadn\'t', would: 'wouldn\'t', could: 'couldn\'t', should: 'shouldn\'t', will: 'won\'t' };
const like = (src, out) => (src[0] === src[0].toUpperCase() && src[0] !== src[0].toLowerCase() ? out[0].toUpperCase() + out.slice(1) : out);
// Only before another word: "that is what he is." must not become "what he's."
const NEXT = '(?=\\s+[A-Za-z0-9%#])';
const PARTICIPLE = 'been|got|seen|had|never|lost|won|gone|done|given|taken|let|run|made|scored|come|put|just|already|only|thrown|turned|played|dropped|stopped|found|left|heard|known|missed|hit|out-gained|not|always|told|forgotten|figured|moved|walked|stood|lived|kicked|beaten|held|kept|started';

/** Keep a shouted word shouted: IT IS GOOD is IT'S GOOD. */
const shout = (word, tail) => `${word}'${word.length > 1 && word === word.toUpperCase() ? tail.toUpperCase() : tail}`;
const RULES = [
  [/\b(is|are|was|were|do|does|did|has|have|had|would|could|should|will) not\b/gi, (m, v) => like(v, NOT[v.toLowerCase()])],
  [/\bcannot\b/gi, (m) => like(m, 'can\'t')],
  [/\blet us\b/gi, (m) => like(m, 'let\'s')],
  [new RegExp(`\\bI am${NEXT}`, 'g'), () => 'I\'m'],
  [new RegExp(`\\b(he|she|it|that|there|here|what|who|where)( is)${NEXT}`, 'gi'), (m, a) => shout(a, 's')],
  [new RegExp(`\\b(you|we|they)( are)${NEXT}`, 'gi'), (m, a) => shout(a, 're')],
  [new RegExp(`\\b(I|you|he|she|we|they|that|it)( will)${NEXT}`, 'gi'), (m, a) => shout(a, 'll')],
  [new RegExp(`\\b(I|you|we|they) have(?=\\s+(?:${PARTICIPLE})\\b)`, 'gi'), (m, a) => shout(a, 've')],
  [new RegExp(`\\b(he|she|it|that) has(?=\\s+(?:${PARTICIPLE})\\b)`, 'gi'), (m, a) => shout(a, 's')],
  [new RegExp(`\\b(I|you|he|she|we|they) would${NEXT}`, 'gi'), (m, a) => shout(a, 'd')],
];
const SLANG = [
  [/\bgoing to(?=\s+[a-z])/g, 'gonna'], [/\bwant to\b/g, 'wanna'], [/\bgot to\b/g, 'gotta'], [/\bout of\b/g, 'outta'],
  [/\bkind of\b/g, 'kinda'], [/\ba lot of\b/g, 'a lotta'],
];

/** The line as he would actually say it. */
export function natural(line, slang = false, night = null) {
  let s = line;
  // The bank was written for one o'clock kickoffs.
  if (night === false) s = s.replace(/\btonight\b/gi, (m) => like(m, 'today')).replace(/\ball night\b/g, 'all day').replace(/\b(a|rough) night\b/g, '$1 day').replace(/^Evening,/, 'Afternoon,');
  if (night) s = s.replace(/\bthis afternoon\b/gi, (m) => like(m, 'tonight')).replace(/\bafternoon\b/g, 'night').replace(/\ball day\b/g, 'all night');
  for (const [re, to] of RULES) s = s.replace(re, to);
  if (slang) for (const [re, to] of SLANG) s = s.replace(re, to);
  return s;
}

/** The same words, spelled so a speech engine says them properly. Never shown. */
export function speakable(line) {
  return line
    .replace(/#(\d+)/g, 'number $1')
    .replace(/\b(\d+)-(\d+)-(\d+)\b/g, '$1, $2 and $3')
    .replace(/\b(\d+)-(\d+)\b/g, '$1 to $2')
    .replace(/&/g, ' and ')
    .replace(/\bQB\b/g, 'quarterback').replace(/\bTDs?\b/g, 'touchdown').replace(/\byds?\b/gi, 'yards')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/(?:\.\.\.|…)\s*/g, ', ')
    // Capitals are for the screen. An engine spells them out, letter by letter.
    .replace(/\b[A-Z]{3,}\b/g, (w) => w[0] + w.slice(1).toLowerCase())
    .replace(/f---/gi, 'fuck').replace(/\s+/g, ' ').trim();
}

/** Split a line into breaths. Short exclamations stay with what follows them. */
export function breaths(line) {
  const parts = line.match(/[^.!?]+[.!?]+["']?|[^.!?]+$/g)?.map((x) => x.trim()).filter(Boolean) || [line];
  const out = [];
  for (const p of parts) {
    if (out.length && (p.length < 6 || out[out.length - 1].length < 5)) out[out.length - 1] += ` ${p}`;
    else out.push(p);
  }
  return out;
}

const PLAIN = { heat: 1, settle: 1, lift: 1, wander: 1 };

/**
 * How one breath is delivered. `energy` 0 is two men chatting at a desk, 1 is a touchdown.
 */
export function delivery(text, seat, energy, i, n, wobble = 0) {
  const shout = /!/.test(text);
  const ask = /\?/.test(text);
  const { heat, settle, lift, wander } = seat.manner || PLAIN;
  let rate = seat.rate * (0.96 + energy * 0.16 * heat);
  let pitch = seat.pitch * (0.98 + energy * 0.1 * heat);
  if (shout) { rate *= 1 + 0.05 * heat; pitch *= 1 + 0.07 * heat; }
  if (ask) pitch *= 1 + 0.06 * lift;
  // A man slows down and settles at the end of a thought.
  if (n > 1 && i === n - 1 && !shout && !ask) { rate *= 1 - 0.05 * settle; pitch *= 1 - 0.04 * settle; }
  if (text.length < 16 && !shout) rate *= 0.93;
  rate *= 1 + wobble * 0.045 * wander;
  pitch *= 1 + wobble * 0.035 * wander;
  if (seat.soft) { rate = seat.rate + (rate - seat.rate) * 0.55; pitch = seat.pitch + (pitch - seat.pitch) * 0.5; }
  return { rate: clamp(rate, 0.6, 1.7), pitch: clamp(pitch, seat.floor ?? 0.6, 1.5), volume: clamp((seat.volume ?? 1) * (0.86 + energy * 0.14 + (shout ? 0.05 : 0)), 0, 1) };
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// -------------------------------------------------------------------------------------------------

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
const live = { on: false, began: 0, word: 0, words: 0, ticks: 0, limit: 0, gen: 0, early: false };

/**
 * How far to trust voices that come from a server. One slow line is nothing: it stays a caption and the
 * next man carries on. Several IN A ROW and the booth uses the machine's own voices for a minute, then
 * tries again. It used to count two misses in a whole evening and never go back, so the good voices
 * went away for the night and nobody was told.
 */
export const TRUST = { MISSES: 3, REST: 60, WAIT: 4500 };
export function createTrust() {
  let misses = 0;
  let until = 0;
  return {
    hit() { misses = 0; },
    /** True when that was one too many. */
    miss(now) {
      if (++misses < TRUST.MISSES) return false;
      misses = 0;
      until = now + TRUST.REST;
      return true;
    },
    resting: (now) => now < until,
    reset() { misses = 0; until = 0; },
  };
}

/**
 * A phone. Its engine takes a moment to start on every piece it is given, and one voice does everybody, so a
 * line goes over whole, and is bent less (`seat.soft`). It also loses a line spoken straight after a cancel.
 */
export const PHONE = typeof navigator !== 'undefined' && /android|iphone|ipad|ipod/i.test(navigator.userAgent || '');

/** Is somebody's voice actually coming out of the speakers? */
export const isSpeaking = () => live.on;

/** How open the speaking man's mouth is, 0..1. Follows the engine's words where it reports them. */
export function mouthOpen() {
  if (!live.on) return 0;
  const now = performance.now();
  const t = now / 1000;
  const flap = Math.abs(Math.sin(t * 15.3)) * 0.65 + Math.abs(Math.sin(t * 9.1 + 1)) * 0.35;
  // Between words, and between breaths, it closes.
  const since = (now - live.word) / 1000;
  return live.words > 1 && since > 0.42 ? Math.max(0, 0.5 - since) : flap;
}

/** Keeps the caption up for as long as he is really talking. Returns true while it should stay. */
export function holdFor(dt) {
  if (!live.on) return false;
  live.ticks += dt;
  const real = (performance.now() - live.began) / 1000;
  // Some engines forget to say they have finished. And when a test runs the clock at a hundred
  // times life, the voice is not what it should be waiting for.
  if (real > live.limit) { live.on = false; return false; }
  return live.ticks < real * 1.6 + 0.4;
}

/** Somebody has news. The man talking gets to the end of his sentence, and that is the end of his turn. */
export function endSentence() { if (live.on) live.early = true; }

export function hush() {
  live.gen++;
  live.on = false;
  try { synth?.cancel(); } catch { /* fine */ }
}

/** Say it. Returns false when there is no engine to say it with; the caption carries it then. */
export function perform(line, seat, energy, onDone, onStall, onHeard) {
  if (!synth) return false;
  const gen = ++live.gen;
  try {
    // Reactive, not a queue: cut off whatever was being said, or thirty seconds of calls back up
    // about plays that are long over.
    const busy = synth.speaking || synth.pending;
    synth.cancel();
    // A voice from a server phrases a whole line by itself, and every extra piece is another wait.
    const whole = speakable(line);
    const parts = PHONE || seat.whole || seat.voice?.localService === false ? [whole] : breaths(whole);
    // Browsers lose a line half way through if nothing is holding on to it.
    live.keep = [];
    let left = parts.length;
    let fired = false;
    let started = false;
    // A voice spoken by a server may simply never arrive.
    // Once for the line, however many breaths of it failed.
    const stalled = () => {
      if (started || fired || gen !== live.gen) return;
      fired = true;
      live.gen++;
      live.on = false;
      try { synth.cancel(); } catch { /* fine */ }
      onStall?.();
    };
    if (onStall && seat.voice?.localService === false) setTimeout(stalled, TRUST.WAIT);
    const done = () => {
      if (fired || gen !== live.gen) return;
      if (--left > 0 && !live.early) return;
      if (left > 0) { live.gen++; try { synth.cancel(); } catch { /* fine */ } }
      fired = true;
      live.on = false;
      onDone?.();
    };
    parts.forEach((text, i) => {
      const u = new SpeechSynthesisUtterance(text);
      const d = delivery(text, seat, energy, i, parts.length, Math.random() * 2 - 1);
      if (seat.voice) u.voice = seat.voice;
      // Android writes en_US, and then does not know its own tag.
      u.lang = (seat.voice?.lang || 'en-US').replace('_', '-');
      u.rate = d.rate;
      u.pitch = d.pitch;
      u.volume = d.volume;
      u.onstart = () => { if (!started) { started = true; onHeard?.(); } if (gen === live.gen) live.word = performance.now(); };
      u.onboundary = (e) => {
        if (gen !== live.gen) return;
        live.word = performance.now();
        live.words++;
        // A line that went over whole can still stop between two sentences: as the first word of the next one comes up.
        if (live.early && parts.length === 1 && e.charIndex > 0 && /[.!?]["']?\s+$/.test(text.slice(0, e.charIndex))) { left = 2; done(); }
      };
      u.onend = done;
      u.onerror = (e) => {
        // Cut off by somebody, us included. That is not the voice failing.
        if (e.error === 'interrupted' || e.error === 'canceled') { done(); return; }
        if (seat.voice?.localService === false && !started) stalled(); else done();
      };
      live.keep.push(u);
    });
    const mine = live.keep;
    const go = () => { if (gen === live.gen) for (const u of mine) synth.speak(u); };
    if (PHONE && busy) setTimeout(go, 80); else go();
    Object.assign(live, { on: true, began: performance.now(), word: performance.now(), words: 0, ticks: 0, limit: 2.5 + line.length * 0.105, early: false });
    return true;
  } catch {
    live.on = false;
    return false;
  }
}

import { saltLead, saltReach, tone, heat } from './salt.js';
import { tidy } from '../core/phrase.js';

/**
 * PICKING A LINE. Shared by the calls (game/announcer.js) and the chat between plays
 * (commentary/banter.js), so nothing either of them says is news to the other.
 *
 * Two rules do the work:
 *  - NOTHING IS SAID WITHOUT THE FACT BEHIND IT. An alternative with a {SLOT} nobody filled is
 *    simply not there to be picked, and neither is a variant whose tags are not all true.
 *  - LEAST RECENTLY SAID FIRST. Every alternative of every segment remembers when it was last
 *    heard, and the pick is made among the third that have gone longest. A pool of eight is heard
 *    eight different ways before one of them comes round, instead of three times in a row.
 */

/**
 * When each thing was last said. Words are kept as a hash, so a few games' worth fits in a small
 * record that outlives the page: the booth does not open tomorrow with today's jokes.
 */
const heard = new Map();
let turn = 0;
const STORE = 'gridiron.heard';
const KEEP = 3000;
const id = (x) => {
  if (typeof x !== 'string') return x;
  let h = 5381;
  for (let i = 0; i < x.length; i++) h = (h * 33 + x.charCodeAt(i)) | 0;
  return h >>> 0;
};
const age = (text) => turn - (heard.get(id(text)) ?? -1e6);
const mark = (x) => { const k = id(x); heard.delete(k); heard.set(k, turn); };

export const resetPhrases = () => { heard.clear(); turn = 0; };
/** Said out loud: it goes to the back of the queue. */
export const markSaid = (text) => { turn++; mark(text); };
export const lastSaidAt = (text) => heard.get(id(text)) ?? null;

export function savePhrases() {
  try {
    const last = [...heard.keys()].filter((k) => typeof k === 'number').slice(-KEEP);
    window.localStorage.setItem(STORE, last.map((k) => k.toString(36)).join(' '));
  } catch { /* it just starts fresh next time */ }
}
export function loadPhrases() {
  try {
    for (const k of (window.localStorage.getItem(STORE) || '').split(' ')) if (k) heard.set(parseInt(k, 36), ++turn);
  } catch { /* nothing to remember */ }
}

const SLOT = /\{([A-Z0-9]+)\}/g;
export function fits(text, slots) {
  if (slots === null) return true; // somebody else fills these
  for (const m of text.matchAll(SLOT)) if (slots?.[m[1]] == null) return false;
  return true;
}

/** One of these, from among those heard longest ago. '' counts for as many chances as it is given. */
function freshest(list, slots, rnd) {
  const ok = list.filter((x) => fits(x, slots));
  if (!ok.length) return null;
  const words = ok.filter(Boolean);
  if (!words.length || rnd() < (ok.length - words.length) / ok.length) return '';
  words.sort((a, b) => age(b) - age(a));
  const pool = words.filter((x) => age(x) > 9e5);
  const from = pool.length ? pool : words.slice(0, Math.max(1, Math.ceil(words.length / 3)));
  return from[Math.floor(rnd() * from.length)];
}

/** Do all of `when`'s tags hold? */
export const holds = (when, tags) => !when || when.split(' ').every((w) => (w[0] === '!' ? !tags?.has(w.slice(1)) : tags?.has(w)));

/** A variant's segments, whichever way it was written. */
export function segmentsOf(v) {
  const say = typeof v === 'object' && !Array.isArray(v) ? v.say : v;
  if (typeof say === 'string') return [[say]];
  return Array.isArray(say[0]) ? say : [say];
}

/**
 * SWAPS. `That (hole|gap|lane) was (shut|closed).` is one line written once and said six ways. Every
 * pairing has to be a sentence. `spread` lists them all, for the tests.
 */
const SWAP = /\(([^()|]*(?:\|[^()|]*)+)\)/;
export function vary(text, rnd = Math.random) {
  let s = text;
  for (let m = SWAP.exec(s); m; m = SWAP.exec(s)) {
    const ways = m[1].split('|');
    s = s.slice(0, m.index) + ways[Math.floor(rnd() * ways.length)] + s.slice(m.index + m[0].length);
  }
  return s;
}
export function spread(text) {
  const m = SWAP.exec(text);
  return m ? m[1].split('|').flatMap((w) => spread(text.slice(0, m.index) + w + text.slice(m.index + m[0].length))) : [text];
}

/**
 * Compose one line from a list of variants, or null when nothing fits. Returns { text, used }:
 * nothing is marked as heard until somebody actually says it — see `commit`.
 */
export function compose(variants, slots, tags, rnd = Math.random) {
  if (!variants?.length) return null;
  const pool = [];
  let total = 0;
  for (const v of variants) {
    const when = v.when;
    if (!holds(when, tags)) continue;
    const segs = segmentsOf(v);
    if (!segs.every((s) => s.some((x) => fits(x, slots)))) continue;
    // The more it asked of the moment, the more it has to say about it.
    const asks = when ? when.split(' ').length : 0;
    const w = (1 + asks * 1.3) * (v.weight || 1) * Math.min(1, 0.12 + age(v) / 14);
    pool.push([v, segs, w]);
    total += w;
  }
  if (!pool.length) return null;
  let at = rnd() * total;
  const [v, segs] = pool.find((p) => (at -= p[2]) <= 0) || pool[pool.length - 1];
  const picked = segs.map((s) => freshest(s, slots, rnd));
  return { text: tidy(vary(picked.join(''), rnd)), used: [v, ...picked.filter(Boolean)] };
}
/** One line from bare segments whose slots are filled elsewhere: the commentary bank's own form. */
export function assembleFresh(parts, rnd = Math.random) {
  const picked = parts.map((s) => freshest(s, null, rnd) || '');
  return { text: tidy(vary(picked.join(''), rnd)), used: picked.filter(Boolean) };
}
export function commit(line) { turn++; line.used.forEach(mark); }

/** The words in <angle brackets> are there in adult mode, at the level's strength, and not otherwise. */
export const spice = (text, level, rnd = Math.random) => tidy(text.replace(/<([^>]*)>/g, (m, w) => (level && rnd() < saltLead(level) + 0.1 ? tone(level, w) : '')));

/**
 * Pick from a clean pool and its salty twin at this level. Salty lines are toned down BEFORE the
 * names go in, so nobody called Hancock is ever tidied up.
 */
export function choose(clean, salty, slots, tags, level, rnd = Math.random) {
  if (level && salty?.length && rnd() < saltLead(level)) {
    // Think of a few, and say the worst.
    const some = [];
    for (let i = 0; i < saltReach(level); i++) { const c = compose(salty, slots, tags, rnd); if (c) some.push(c); }
    if (some.length) {
      const best = some.reduce((a, b) => (heat(b.text) > heat(a.text) ? b : a));
      return { ...best, text: tone(level, best.text), salty: true };
    }
  }
  return compose(clean, slots, tags, rnd);
}

const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const numberWord = (n) => NUMBERS[n] ?? String(n);
export const yardsWord = (n) => (n === 1 ? 'a yard' : `${numberWord(n)} yards`);

/** A capital after every full stop, except the ones that are only trailing off... like this. */
export const sentences = (s) => s.replace(/(^|[^.][.!?]["']?\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase());

/**
 * Put the facts in. A team is "the Stampede" in a sentence and plain "Stampede" where a person
 * would drop the article: "The {T} defense", "{T} ball!", "Touchdown, {T}!"
 */
export function fillSlots(text, slots) {
  // A name in the middle of a shouted line is shouted too.
  const words = text.replace(SLOT, '').match(/[A-Za-z]{2,}/g) || [];
  const shouted = words.length > 2 && words.filter((w) => w === w.toUpperCase()).length > words.length * 0.6;
  const loud = (v) => (shouted ? String(v).toUpperCase() : String(v));
  const out = text.replace(SLOT, (m, key, at) => {
    let v = slots?.[key];
    if (typeof v === 'function') v = v();
    if (v == null) return '';
    if (key !== 'T' && key !== 'F') return loud(v);
    const before = text.slice(0, at);
    const after = text.slice(at + m.length);
    const bare = /\bthe $/i.test(before) || /^ (ball|territory|defense|sideline|football)\b/.test(after)
      || (/, $/.test(before) && /^[.!?]/.test(after));
    return loud(bare ? v : `the ${v}`);
  });
  return sentences(out);
}

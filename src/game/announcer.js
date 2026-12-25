/**
 * THE BROADCAST BOOTH. Two chairs: one calls the play, one has opinions about it. Who sits in them
 * is data/crews.js, what they say is data/calls.js, how a line is picked is data/phrasebook.js.
 * This file owns the MICROPHONE: voices, priority, timing, and the caption that goes with them.
 *
 * WHERE THE VOICES COME FROM: the ones installed on the machine, through the Web Speech API. There
 * is no network code here. NATURAL VOICES, off until the player turns it on, lets the browser use
 * voices it has a server for.
 *
 * What makes it a booth and not two announcers taking turns:
 *   1. PRIORITY, AND MANNERS. Nobody is ever cut off in the middle of a sentence. A touchdown gets the
 *      microphone at the end of this sentence, a tackle at the end of this line; and a line that has
 *      waited too long is dropped, because describing the past is worse than silence.
 *   2. AN EXCHANGE IS A CHAIN. The answer starts when the line before it is really over, and the
 *      snap of the ball ends any conversation at the end of the sentence.
 *   3. THE SECOND CHAIR ONLY ANSWERS WHAT IS WORTH ANSWERING.
 *
 * Everything still works as captions when there is no speech engine.
 */

import { COMMENTARY } from '../tuning.js';
import { CALLS, FLOW } from '../data/calls.js';
import { onAir, crewById } from '../data/crews.js';
import { choose, commit, fillSlots, markSaid, lastSaidAt, resetPhrases } from '../data/phrasebook.js';
import { natural, perform, hush, holdFor, isSpeaking, endSentence, createTrust, PHONE } from './speech.js';

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;

/** The two chairs. Whoever is on the air sits in them: see `seatCrew`, and data/crews.js. */
export const BOOTH = { pbp: { id: 'pbp', volume: 1 }, color: { id: 'color', volume: 1 } };

/** Names that read as female on the common engines. */
const FEMININE = /zira|hazel|susan|catherine|samantha|victoria|karen|moira|tessa|aria|jenny|michelle|\bava\b|emma|sonia|libby|natasha|clara|emily|molly|martha|nicky|allison|\bzoe\b|serena|\bkate\b|fiona|veena|joelle|noelle|female/i;
const MASCULINE = /david|\bmark\b|george|daniel|\balex\b|aaron|arthur|gordon|oliver|james|richard|\bpaul\b|rishi|\btom\b|\bguy\b|\bevan\b|nathan|\blee\b|\bmale\b/i;
/** An iPhone hands these over with the rest: singing bells, robots and a man made of bubbles. */
const NOVELTY = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical|junior|ralph|kathy|fred|princess)\b/i;
/** And these are real, but thirty years old. */
const STIFF = /\b(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b|espeak/i;
const REGION = { us: 20, ca: 15, gb: 13, au: 12, ie: 11, nz: 10, za: 6 };

/** Put a crew on the air. Safe to call mid-game: the next line is theirs. */
export function seatCrew(id) {
  const crew = crewById(id);
  onAir.crew = crew;
  for (const seat of ['pbp', 'color']) {
    const voice = BOOTH[seat].voice;
    for (const k of Object.keys(BOOTH[seat])) delete BOOTH[seat][k];
    Object.assign(BOOTH[seat], { id: seat, volume: 1, slang: false, voice }, crew[seat]);
  }
  pickVoices();
  return crew;
}

let enabled = true;
let ready = false;

/** What's on the microphone right now, for the on-screen subtitle. */
export const feed = { text: '', who: null, t: 0, priority: -1, flow: false };

const lastSaid = new Map();
let lastAny = 0;
let clock = 0;

/**
 * Call counters. Sampling `feed` from the outside is not good enough to measure coverage —
 * several calls can land inside a single simulated slice and only the last one is still on the
 * microphone when you look. These count at the source.
 */
export const stats = {
  calls: 0,
  answers: 0,
  suppressed: 0,
  /** Lines that actually reached the microphone. */
  byKey: Object.create(null),
  /**
   * Every invocation, including suppressed ones. Kept separate from `byKey` because those two
   * diverging is the only way to tell "the game never produced that event" from "he was talked
   * over" — and those have opposite fixes.
   */
  attempts: Object.create(null),
  /** Seconds each big call stood waiting for somebody to finish his sentence. */
  waits: [],
  /** Big calls that never got said, because something bigger happened first. */
  lost: [],
};
export function resetStats() {
  stats.calls = 0;
  stats.answers = 0;
  stats.suppressed = 0;
  stats.byKey = Object.create(null);
  stats.attempts = Object.create(null);
  stats.waits = [];
  stats.lost = [];
}
/** Bumped on every new call; invalidates any follow-up still waiting to be delivered. */
let gen = 0;

let crude = 0;
/** How crude the reflex calls may be right now, 0..10. Set by the commentary layer. */
export function setCrude(level) {
  crude = Math.max(0, Number(level) || 0);
}

const PRIORITY = {
  stuffed: 2,
  tackle: 2,
  sideline: 2,
  returned: 2,
  pickReturn: 2,
  fielded: 1,
  setup: 1,
  trash: 0,
  oddity: 0,
  praise: 0,
  incomplete: 1,
  caught: 1,
  firstDown: 1,
  pitch: 1,
  drop: 2,
  brokenUp: 2,
  kickoff: 2,
  punt: 1,
  fgGood: 4,
  fgMiss: 4,
  fgBlocked: 5,
  doink: 5,
  jinx: 5,                 // ahead of anybody's chatter: a jinx nobody heard is only a hard kick
  jinxed: 6,
  jinxBeat: 6,
  patGood: 2,
  closeGame: 2,
  fogIn: 2,
  fogBack: 2,
  fogThins: 2,
  fogOut: 2,
  downpour: 2,
  slackens: 2,
  squall: 2,
  glassRain: 2,
  glassSnow: 2,
  glassFog: 2,
  glassSunset: 2,
  whiteout: 2,
  whiteOver: 2,
  snowEases: 2,
  pilingUp: 2,
  mudBath: 2,
  golden: 2,
  sunset: 2,
  lampsOn: 2,
  overtimeNerves: 2,
  // Above anything the commentary brain can score a play at (0 to 14). Neither may be missed.
  overtime: 15,
  overtimeWin: 15,
  clockLow: 2,
  contested: 3,
  sack: 3,
  bigreturn: 3,
  spinoff: 3,
  patMiss: 3,
  kickOut: 3,
  shank: 3,
  pinned: 3,
  puntBlocked: 6,
  turnoverOnDowns: 3,
  fireOut: 3,
  bigHit: 4,
  fumble: 5,
  pitchLoose: 5,
  recover: 5,
  lateHit: 5,
  scoopSix: 7,
  intercept: 5,
  safety: 5,
  monsterHit: 6,
  onFire: 6,
  touchdown: 7,
  pickSix: 7,
};

/** Seconds before the same key can be used again. */
const COOLDOWN = {
  tackle: 3,
  stuffed: 3,
  setup: 5,
  trash: 24,
  // Long. An oddity is a garnish — one every couple of minutes lands, one every drive grates.
  oddity: 55,
  praise: 22,
  incomplete: 3,
  caught: 6,
  firstDown: 8,
  pitch: 6,
  bigHit: 3,
  spinoff: 5,
  sack: 4,
  kickoff: 5,
  punt: 8,
  // One or the other: he says they are punting, or he calls the punt.
  punted: 4,
  closeGame: 40,
  overtimeNerves: 35,
  clockLow: 30,
};
const DEFAULT_COOLDOWN = 2;
/** Nothing routine inside this window of the last call, whatever the key. */
const GLOBAL_GAP = 0.9;
/** Only calls at or above this priority earn an answer from Rex. */
const ANSWER_FLOOR = 2;

// ---------------------------------------------------------------------------------------------
// Voice assignment
// ---------------------------------------------------------------------------------------------

/**
 * NATURAL VOICES. Some browsers offer voices that sound like people and are spoken by a server: the
 * browser sends it each line. That is the player's choice to make, so nothing but the machine's own
 * voices is ever used until they have made it.
 */
let natural_ = false;
const trust = createTrust();
let rested = false;
/** Two of them are children. */
const isNatural = (v) => v.localService === false && /natural/i.test(v.name) && !/\b(ana|maisie)\b/i.test(v.name) && /^en(-|_|$)/i.test(v.lang);
export const naturalAvailable = () => !!synth && synth.getVoices().some(isNatural);
export function setNaturalVoices(on) {
  natural_ = !!on;
  trust.reset();
  rested = false;
  pickVoices();
}
/** Turned on, but not answering just now. The settings screen says so. */
export const naturalResting = () => natural_ && rested;
function onStall(seat, line) {
  if (!natural_ || seat.voice?.localService !== false || !trust.miss(clock)) return;
  rested = true;
  pickVoices();
  if (feed.text === line) perform(line, seat, 0.5, null);
}
function localVoices() {
  const all = synth ? synth.getVoices().filter((v) => v.localService !== false) : [];
  const en = all.filter((v) => /^en(-|_|$)/i.test(v.lang));
  const real = en.filter((v) => !NOVELTY.test(v.name));
  return real.length ? real : en.length ? en : all;
}
/** A voice's language the way everybody but Android writes it. */
const langOf = (v) => (v.lang || '').replace('_', '-');

/** How well one of the machine's own voices suits a chair. A phone names its voices after places, so most say nothing. */
function suits(v, seat) {
  const sex = FEMININE.test(v.name) ? 'f' : MASCULINE.test(v.name) ? 'm' : '';
  const region = REGION[langOf(v).slice(3, 5).toLowerCase()] ?? 1;
  return (sex ? ((sex === 'f') === !!seat.woman ? 40 : -20) : 0)
    + (seat.accent ? (seat.accent.test(langOf(v)) ? 45 : region / 2) : region)
    + (seat.match.test(v.name) ? 15 : 0) + (/enhanced|premium|siri|neural/i.test(v.name) ? 25 : 0) - (STIFF.test(v.name) ? 60 : 0);
}

/** THE PLAYER'S OWN CHOICE, for either chair. Null leaves it to `suits`. Only ever the machine's own voices. */
const chosen = { pbp: null, color: null };
const keyOf = (v) => `${v.voiceURI || v.name}|${v.lang}`;
export function voiceChoices() {
  if (natural_ && naturalAvailable()) return [];
  const list = localVoices();
  return list.map((v) => {
    const place = langOf(v).slice(3);
    const name = v.name.replace(/^Microsoft /, '').replace(/ - English.*$/, '');
    const twins = list.filter((o) => o.name === v.name);
    return { key: keyOf(v), name: `${name}${twins.length > 1 ? ` ${twins.indexOf(v) + 1}` : ''}${place && !/english/i.test(name) ? ` (${place})` : ''}` };
  });
}
export function setVoiceChoice(id, key) {
  chosen[id] = key || null;
  pickVoices();
}
/** A few words, so somebody choosing can hear what they are choosing. */
export function sampleVoice(id) {
  const seat = BOOTH[id];
  if (synth && seat.voice) perform(id === 'pbp' ? `${seat.call} here. Third and long, and here comes the blitz!` : `This is ${seat.call}. I have seen better tackling at a wedding.`, seat, 0.5, null);
}

/**
 * Give each seat a voice, and never the same one. What is installed varies wildly by machine, so
 * this ranks what is there rather than naming anything, and a machine with one voice still gets two
 * people out of it: the crew's own pace and pitch keep them apart.
 */
function pickVoices() {
  if (!synth) return;
  // Settings load before anybody is in the chairs. In a browser whose voices are ready at once this
  // used to throw, and took the whole game with it: a black screen. `seatCrew` picks again.
  if (!BOOTH.pbp?.match || !BOOTH.color?.match) return;
  const local = localVoices();
  const people = natural_ && !rested ? synth.getVoices().filter(isNatural) : [];
  if (!local.length && !people.length) return;

  // Somebody the player has chosen is spoken for before anybody else sits down.
  const asked = {};
  if (!people.length) for (const id of ['pbp', 'color']) asked[id] = chosen[id] && local.find((v) => keyOf(v) === chosen[id]);
  const taken = [asked.pbp, asked.color].filter(Boolean);
  for (const id of ['pbp', 'color']) {
    const seat = BOOTH[id];
    const base = onAir.crew[id];
    seat.rate = base.rate;
    seat.pitch = base.pitch;
    seat.soft = false;
    const free = (list) => list.filter((v) => !taken.includes(v));
    const kin = (v) => FEMININE.test(v.name) === !!seat.woman;
    // Everybody has a voice of their own, or two crews with the same tastes are the same two men.
    const best = free(people).find((v) => seat.own.test(v.name))
      || free(people).find((v) => seat.accent?.test(v.lang) && seat.natural.test(v.name))
      || free(people).find((v) => /en-us/i.test(v.lang) && seat.natural.test(v.name))
      || free(people).find((v) => /en-(us|gb|au|ca)/i.test(v.lang) && kin(v));
    const voice = best || asked[id] || free(local).sort((a, b) => suits(b, seat) - suits(a, seat))[0] || local[0] || people[0];
    seat.voice = voice;
    // A voice that already sounds like a person is only spoiled by bending it.
    if (best) seat.pitch = 1 + (base.pitch - 1) * 0.45;
    else {
      // A deep part in a woman's voice sounds mangled, not deep.
      if (!seat.woman && FEMININE.test(voice.name)) seat.pitch = Math.max(base.pitch, 0.9);
      // The voice in a phone is a good one played fast and pushed about, and that is what made it a robot.
      if (PHONE) { seat.soft = true; seat.rate = 1 + (base.rate - 1) * 0.6; seat.pitch = 1 + (seat.pitch - 1) * 0.6; }
    }
    taken.push(voice);
  }
  BOOTH.color.solo = BOOTH.color.voice === BOOTH.pbp.voice;
  if (BOOTH.color.solo) {
    // Only one voice on the machine. Lean on pitch and pace so it is still clearly two people.
    BOOTH.color.pitch = PHONE ? 0.82 : 0.62;
    BOOTH.color.rate = 0.92;
    BOOTH.pbp.pitch = PHONE ? 1.06 : 1.16;
  }
  ready = true;
}

/**
 * THE STADIUM VOICE. Not one of the crew: the man in the rafters who says a team's name when somebody picks it.
 * Low and slow, and in ONE breath: every separate piece costs the best part of a second of silence. He keeps off the caption feed, and says
 * nothing when the announcers are muted.
 */
const RAFTERS = {
  id: 'rafters', volume: 1, whole: true, match: /david|\bmark\b|\bguy\b|daniel|aaron|\bevan\b/i, accent: /en-us/i,
  manner: { heat: 0, settle: 0, lift: 0, wander: 0 },
};
/** The deepest of the natural ones, best first. */
const DEEP = [/christopher/i, /\beric\b/i, /steffan/i, /roger/i, /davis/i, /\bguy\b/i, /brian/i];
export function stadiumVoice() {
  const people = natural_ && !rested && synth ? synth.getVoices().filter(isNatural) : [];
  const best = DEEP.map((re) => people.find((v) => re.test(v.name))).find(Boolean);
  const voice = best || localVoices().sort((a, b) => suits(b, RAFTERS) - suits(a, RAFTERS))[0];
  if (!voice) return null;
  // Pushed all the way down, a woman's voice or a phone's sounds broken and not big.
  const gentle = PHONE || FEMININE.test(voice.name);
  return { ...RAFTERS, voice, rate: 0.9, pitch: gentle ? 0.74 : best ? 0.72 : 0.62, floor: 0.45 };
}
/** Say it from the rafters. False if nobody will hear it. */
export function fromTheRafters(line) {
  const seat = enabled ? stadiumVoice() : null;
  return !!seat && perform(line, seat, 1, null);
}

export function initAnnouncer() {
  seatCrew(onAir.crew.id);
  if (!synth) return;
  // getVoices() is empty until the engine has loaded them, and fires this once it has.
  synth.addEventListener?.('voiceschanged', pickVoices);
}

/** What the booth actually ended up sounding like — surfaced by DBG for verification. */
export function boothInfo() {
  return {
    hasSpeech: !!synth,
    ready,
    enabled,
    crew: onAir.crew.id,
    natural: natural_,
    resting: rested,
    voiceCount: synth ? synth.getVoices().length : 0,
    pbp: { name: BOOTH.pbp.name, voice: BOOTH.pbp.voice?.name || null, rate: BOOTH.pbp.rate, pitch: BOOTH.pbp.pitch },
    color: { name: BOOTH.color.name, voice: BOOTH.color.voice?.name || null, rate: BOOTH.color.rate, pitch: BOOTH.color.pitch },
    sharingOneVoice: !!BOOTH.color.solo,
    available: synth ? synth.getVoices().map((v) => `${v.name} [${v.lang}]${v.localService ? '' : ' (net)'}`) : [],
  };
}

export const isAnnouncerOn = () => enabled;
export function setAnnouncer(v) {
  enabled = v ?? !enabled;
  if (!enabled) stopAnnouncer();
  return enabled;
}
export const announcerHasVoice = () => ready && !!BOOTH.pbp.voice;

/** Advance cooldown timers. Call once per frame with REAL dt — speech runs on wall time. */
export function tickAnnouncer(dt) {
  clock += dt;
  // Between lines, so nobody changes voice in the middle of one.
  if (rested && !trust.resting(clock) && !isSpeaking()) { rested = false; pickVoices(); }
  if (feed.t > 0) feed.t -= dt;
  // The estimate is only an estimate. While he is still talking, the line is still his.
  if (holdFor(dt) && feed.text) feed.t = Math.max(feed.t, 0.3);
  // A big call has an answer coming, and that is half the fun of it. Smaller news can wait for it.
  const owed = chain && feed.priority >= COMMENTARY.CUT_IN && held && held.prio <= feed.priority;
  if (held && feed.t <= 0 && !owed) {
    const h = held;
    held = null;
    if (h.until > clock) {
      if (h.big) stats.waits.push(clock - h.since);
      deliver(h.line, h.seat, h.prio, h.answer);
    } else if (h.big) stats.lost.push(h.line);
    if (stats.waits.length > 200) stats.waits.shift();
    if (stats.lost.length > 50) stats.lost.shift();
  } else if (chain && feed.t <= 0 && !isSpeaking()) {
    // The other chair, straight off the back of it.
    lastAny = clock;
    const [[who, next], ...rest] = chain;
    deliver(next, who, Math.max(0, feed.priority - 1), rest.length ? rest : null);
  }
}

const roll = (ctx) => (ctx?.rand ? ctx.rand() : Math.random());

/** Everything a line may mention: the caller's facts, plus the names of the two in the chairs. */
const slotsFor = (ctx, seat) => ({ ...ctx.slots, MATE: seat === BOOTH.pbp ? BOOTH.color.call : BOOTH.pbp.call });

/**
 * One line for this moment, or null. The crew's own lines sit in the same pool as everybody's and
 * are leaned on harder, which is all it takes for one crew not to sound like another.
 */
function pickLine(key, column, ctx, seat) {
  const mine = onAir.crew.lines[key];
  const lean = (v) => (typeof v === 'object' && !Array.isArray(v) ? { weight: COMMENTARY.CREW_LEAN, ...v } : { weight: COMMENTARY.CREW_LEAN, say: v });
  const pool = (name) => {
    const shared = CALLS[key]?.[name] || [];
    const own = mine?.[name];
    return own ? [...shared, ...cached(own, lean)] : shared;
  };
  const [clean, salty] = column === 'answer' ? ['answer', 'saltyAnswer'] : ['lines', 'salty'];
  const slots = slotsFor(ctx, seat);
  let last = null;
  for (let i = 0; i < 12; i++) {
    const c = choose(pool(clean), pool(salty), slots, ctx.tags, crude, () => roll(ctx));
    if (!c) return last;
    const text = fillSlots(c.text, slots);
    // The very same sentence, names and all, is the one thing nobody misses.
    if (lastSaidAt(text) == null) return { text, used: c.used, salty: c.salty };
    if (!last || lastSaidAt(text) < lastSaidAt(last.text)) last = { text, used: c.used, salty: c.salty };
  }
  return last;
}
const wrapped = new WeakMap();
function cached(list, make) {
  if (!wrapped.has(list)) wrapped.set(list, list.map(make));
  return wrapped.get(list);
}
const said = (line) => { commit(line); markSaid(line.text); };
export const resetSpokenHistory = resetPhrases;
/** One line of a call without saying it, for tests. */
export const sample = (key, ctx = {}, column = 'lines') => pickLine(key, column, { slots: {}, tags: new Set(), ...ctx }, BOOTH[(CALLS[key]?.by === 'color') !== (column === 'answer') ? 'color' : 'pbp']);

/**
 * Make a call. Returns the line spoken, or null if it was suppressed or nothing true fitted.
 * `ctx` is { slots, tags, rand }: the facts it may use, and what kind of moment it is.
 */
export function announce(key, ctx = {}) {
  const entry = CALLS[key];
  if (!entry) return null;
  stats.attempts[key] = (stats.attempts[key] || 0) + 1;

  const prio = PRIORITY[key] ?? 1;

  // Something more important is mid-sentence.
  if (feed.t > 0 && prio < feed.priority) return (stats.suppressed++, null);
  // Don't talk over the top of the booth for routine calls.
  if (prio < 2 && clock - lastAny < GLOBAL_GAP) return (stats.suppressed++, null);
  if (clock - (lastSaid.get(key) ?? -999) < (COOLDOWN[key] ?? DEFAULT_COOLDOWN)) return (stats.suppressed++, null);

  const seat = BOOTH[entry.by || 'pbp'];
  const line = pickLine(key, 'lines', ctx, seat);
  if (!line) return null;
  lastSaid.set(key, clock);
  lastAny = clock;

  // The other chair answers, but only things worth answering, and only some of the time.
  let answer = null;
  if (seat === BOOTH.pbp && roll(ctx) < (entry.odds ?? 0)) answer = pickLine(key, 'answer', ctx, BOOTH.color);
  if (answer) stats.answers++;
  stats.calls++;
  stats.byKey[key] = (stats.byKey[key] || 0) + 1;

  said(line);
  if (answer) said(answer);
  take(line.text, seat, prio, answer ? [[BOOTH.color, answer.text]] : null, 'live', key);
  return line.text;
}

// ---------------------------------------------------------------------------------------------
// FLOW — the running call while the ball is live.
// ---------------------------------------------------------------------------------------------

/**
 * Measured before this existed: the ball was live about 2.6 seconds a play, the booth was talking
 * for 26% of that, 44% of plays went by without a single word until the whistle, and the first
 * word came 1.5 seconds after the snap — past the middle of the play. The action happened in
 * silence and the booth reacted to it afterwards.
 *
 * Real play-by-play narrates: takes the snap... drops back... fires... CAUGHT at the 40. These are
 * those lines. They are deliberately a separate tier with two rules that keep them from wrecking
 * the calls that matter:
 *
 *   1. A flow line does not touch the global gap, and it goes out at a priority below everything, so
 *      a catch, a hit or a pick is always next.
 *   2. A flow line never talks over anything, another flow line included. It is simply skipped — the
 *      play has moved on, and so should he.
 *
 * Short on purpose: a play is two or three seconds, and a line that takes two seconds to say is
 * describing the past by the time it is finished.
 */
/** Seconds between two flow lines. Shorter than any event gap: this is the fast patter. */
const FLOW_GAP = 0.45;
let lastFlow = -999;

/**
 * Say a FLOW line. `ctx` may carry { num, team, yard, rand }. Returns the line, or null when it
 * was skipped — which is often, and fine: a missed "looking..." costs nothing.
 */
export function narrate(key, ctx = {}) {
  const pool = FLOW[key];
  if (!pool) return null;
  stats.attempts[`flow:${key}`] = (stats.attempts[`flow:${key}`] || 0) + 1;
  // Never over anybody, himself included: "past the 40, past the..." is a man falling down stairs.
  if (feed.t > 0 || held || isSpeaking()) return (stats.suppressed++, null);
  if (clock - lastFlow < FLOW_GAP) return (stats.suppressed++, null);
  const slots = slotsFor(ctx, BOOTH.pbp);
  const picked = choose(pool.lines, pool.salty, slots, ctx.tags, crude, () => roll(ctx));
  if (!picked) return null;
  commit(picked);
  const line = fillSlots(picked.text, slots);
  lastFlow = clock;
  stats.calls++;
  stats.byKey[`flow:${key}`] = (stats.byKey[`flow:${key}`] || 0) + 1;
  // Below every real priority, so any event is next after it — and NOT through lastAny, so
  // it never holds an event back under the global gap.
  deliver(line, BOOTH.pbp, -1, null);
  feed.flow = true;
  return line;
}

/**
 * Speak lines composed elsewhere — this is the seam the commentary brain in `src/commentary/`
 * delivers through.
 *
 * This module owns VOICES, PRIORITY and TIMING. It does not own what gets said: once there is a
 * system upstream that knows the game has a storyline, letting the output stage also pick lines
 * from a fixed pool would mean two things choosing the subject and neither knowing about the
 * other. So the brain composes, and this decides whether there is room to say it.
 *
 * Returns true if it reached the microphone.
 */
export function speakLines(leadText, answerText, priority = 5, key = 'brain') {
  if (!leadText && !answerText) return false;
  stats.attempts[key] = (stats.attempts[key] || 0) + 1;

  // Same interrupt and spacing rules everything else obeys.
  if (feed.t > 0 && priority < feed.priority) return (stats.suppressed++, false);
  if (priority < 4 && clock - lastAny < GLOBAL_GAP) return (stats.suppressed++, false);

  lastAny = clock;
  stats.calls++;
  stats.byKey[key] = (stats.byKey[key] || 0) + 1;
  if (answerText) stats.answers++;

  const seat = leadText ? BOOTH.pbp : BOOTH.color;
  take(leadText || answerText, seat, priority, leadText && answerText ? [[BOOTH.color, answerText]] : null, key === 'halftime' ? 'now' : '');
  return true;
}

/**
 * A few lines back and forth, in the quiet between plays: [{ seat, text }, ...]. Said at the lowest
 * priority there is, so anything on the field takes the microphone off them.
 */
/** The rest of a story a play got in the way of, if nobody has forgotten it. */
let parked = null;
let keeps = false;
const ASKED = ['You asked me something. ', 'To answer your question. ', 'Your question, by the way. '];
const BACK = { pbp: ['So, you were saying. ', 'Go on. ', 'Before that play. ', 'Sorry, go on. '], color: ['Anyway. ', 'As I was saying. ', 'So, anyway. ', 'Where was I? ', 'Back to my thing. '] };
export function resumeTalk() {
  const p = parked;
  if (!p || feed.t > 0 || held) return false;
  parked = null;
  if (p.until < clock) return false;
  const [[who, text], ...rest] = p.lines;
  const back = p.asked ? ASKED : BACK[who === BOOTH.pbp ? 'pbp' : 'color'];
  lastAny = clock;
  keeps = true;
  take(back[Math.floor(Math.random() * back.length)] + text, who, 0, rest.length ? rest : null);
  return true;
}

/** A new game. Nobody finishes a sentence from the last one. */
export function clearBooth() {
  held = chain = parked = null;
  feed.t = 0;
  feed.text = '';
  gen++;
  // `hush`, not a bare cancel: a line cut off on purpose is not a voice that failed to answer.
  hush();
}

export function converse(lines) {
  if (!lines?.length || feed.t > 0 || held) return false;
  lastAny = clock;
  stats.calls++;
  stats.byKey.chat = (stats.byKey.chat || 0) + 1;
  keeps = !!lines.keeps;
  const [first, ...rest] = lines.map((l) => [BOOTH[l.seat], l.text]);
  take(first[1], first[0], 0, rest.length ? rest : null);
  return true;
}

/** The ball is about to be snapped: whoever is talking finishes his sentence, and that is all. */
export function wrapUp() {
  if (chain && (feed.priority > 0 || chain.length === 1)) chain = chain.slice(0, 1);
  else {
    if (chain && keeps) parked = { lines: chain, asked: /\?$/.test(feed.text), until: clock + COMMENTARY.CHAT_KEEPS };
    chain = null;
  }
}

/** Is there room to start something? */
export const boothQuiet = (gap = 0) => feed.t <= 0 && !held && !chain && clock - lastAny > gap;

/** Roughly how long a line takes to say, so the subtitle tracks the audio. */
const spokenTime = (line, seat) => clamp((line.length * 0.058) / (seat.rate || 1), 1.0, 3.6);

/** The one line waiting for whoever is talking to finish. */
let held = null;
/** What is still to come of the exchange on the air now: [[seat, line], ...]. */
let chain = null;

/**
 * Take the microphone, or wait for it. Something huge on the field gets it at the end of the sentence, anything else
 * when he is done, and is dropped if the moment has gone by then. Nobody gets it before the end of a big call.
 * `how` is 'live' for a call of something that just happened, and 'now' for the halftime desk, which runs its own clock.
 */
const NEWS = new Set(['intercept', 'recover', 'safety', 'touchdown', 'pickSix', 'scoopSix', 'overtime', 'overtimeWin']);
function take(line, seat, prio, answer, how = '', key = '') {
  if (feed.t > 0 && !(how === 'now' && prio > feed.priority)) {
    const big = how === 'live' && prio >= COMMENTARY.CUT_IN;
    // Something that happened beats something somebody thinks, however strongly he thinks it.
    // And who has the ball now beats how hard somebody got hit, until somebody scores with it.
    const wins = !held || (NEWS.has(held.key) && !NEWS.has(key) ? false : big === held.big ? prio >= held.prio : big);
    if (held?.big && wins) stats.lost.push(held.line);
    if (wins) held = { line, seat, prio, answer, big, key, since: clock, until: clock + (big ? COMMENTARY.HOLD_BIG : COMMENTARY.HOLD_LINE) };
    if (big && feed.priority < COMMENTARY.CUT_IN) endSentence();
    return;
  }
  deliver(line, seat, prio, answer);
}

function deliver(line, seat, prio, answer) {
  held = null;
  chain = answer;
  gen++;
  const myGen = gen;
  line = natural(line, seat.slang, onAir.night);

  feed.text = line;
  feed.who = seat;
  feed.priority = prio;
  // Real lines clear the flag; narrate() sets it straight back after delivering a flow line.
  feed.flow = false;
  feed.t = spokenTime(line, seat);

  // The desk is a conversation; a call from the booth is as excited as what it is calling. When he
  // has finished, the next man may start: the caption need not wait for its own estimate.
  // Only if he really said it: a voice that is refused or missing reports itself finished at once.
  const began = clock;
  const about = feed.t;
  speak(line, seat, () => { if (myGen === gen && clock - began > about * 0.4) feed.t = Math.min(feed.t, 0.12); }, prio >= 9 ? 0.15 : clamp(0.25 + prio * 0.13, 0.1, 1));
}

function speak(line, seat, onDone, energy) {
  if (!enabled || !ready) return false;
  return perform(line, seat, energy, onDone, () => onStall(seat, line), () => { if (seat.voice?.localService === false) trust.hit(); });
}

export function stopAnnouncer() {
  gen++;
  held = null;
  chain = null;
  hush();
  feed.text = '';
  feed.who = null;
  feed.t = 0;
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

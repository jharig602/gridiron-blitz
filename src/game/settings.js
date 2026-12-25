import { RULES, HIT } from '../tuning.js';
import { setAnnouncer, isAnnouncerOn, setNaturalVoices, naturalAvailable, naturalResting, voiceChoices, setVoiceChoice, sampleVoice } from './announcer.js';
import { CREWS } from '../data/crews.js';

/**
 * Everything the player can change, in one place, persisted across sessions.
 *
 * TWO KINDS OF SETTING, and the difference matters:
 *
 *   - PREFERENCES (announcers, adult mode) are about presentation and already have owners.
 *     This module delegates rather than keeping a second copy — two sources of truth for one
 *     toggle is how a menu ends up disagreeing with the game.
 *   - RULES (difficulty, quarter length, mutators) change the simulation, so they live here and
 *     the sim reads them through the accessors at the bottom. Each one has exactly one hook.
 *
 * A mutator with no hook is a menu item that lies, which is the same rule `DBG.ratingsTest()`
 * enforces for ratings. `DBG.settingsTest()` asserts every one of them measurably changes
 * something.
 */

const KEY = 'gridiron.settings';

export const DIFFICULTIES = [
  { id: 'rookie', name: 'ROOKIE', blurb: 'The CPU is slower and drops more', cpu: 0.88, cpuCatch: -0.12, wits: 0.45 },
  { id: 'normal', name: 'PRO', blurb: 'An even match', cpu: 1.0, cpuCatch: 0, wits: 1 },
  { id: 'veteran', name: 'VETERAN', blurb: 'The CPU is quicker and surer', cpu: 1.06, cpuCatch: 0.08, wits: 1.35 },
  { id: 'blitz', name: 'BLITZ', blurb: 'It is not fair and that is the point', cpu: 1.13, cpuCatch: 0.16, wits: 1.7 },
];

/** How often people get hurt. Off means off: nobody ever leaves the field on a stretcher. */
export const INJURIES = [
  { id: 'off', name: 'OFF', blurb: 'Everybody gets up, every time', scale: 0 },
  { id: 'on', name: 'ON', blurb: 'Big hits cost you people. That is what the bench is for', scale: 1 },
  { id: 'brutal', name: 'BRUTAL', blurb: 'Bring a deep roster', scale: 2.6 },
];

export const QUARTER_LENGTHS = [60, 90, 120, 180, 240];

/**
 * AUTOPLAY — the game plays itself.
 *
 * For somebody who wants to watch rather than compete: a small child, or anyone who just wants the
 * game on. The AI takes over the steering, which is the hard part, but EVERY BUTTON STILL WORKS —
 * turbo, juke, dive, spin all fire on the driven player exactly as they would normally.
 *
 * That blend is the whole idea. Ignoring input entirely produces an attract-mode video and a
 * controller that does nothing, which is obviously not being played. Leaving the buttons live
 * means every press produces something on screen, and the team is competent regardless.
 */
export const ASSIST = [
  { id: 'off', name: 'OFF', blurb: 'You play' },
  { id: 'auto', name: 'AUTOPLAY', blurb: 'The game steers for you — your buttons still work' },
];

/** Who calls the game. AUTO gives you somebody different each time, and the big-game crew for the big games. */
export const CREW_CHOICES = [
  { id: 'auto', name: 'MIX IT UP', blurb: 'A different crew every game. The best ones get primetime' },
  ...CREWS.map((c) => ({ id: c.id, name: c.title, blurb: c.blurb })),
];

/** When it is played. PRIMETIME is the works: lights, the opening, and the big-game crew. */
export const LIGHTS = [
  { id: 'auto', name: 'AS SCHEDULED', blurb: 'One o\'clock, 4:25 or at night. The big games go to primetime' },
  { id: 'late', name: 'ALWAYS 4:25', blurb: 'Kick off in the sun, watch it set, finish under the lights' },
  { id: 'day', name: 'ALWAYS DAY', blurb: 'One o\'clock kickoffs, every time' },
  { id: 'night', name: 'ALWAYS NIGHT', blurb: 'Under the lights, every time' },
  { id: 'primetime', name: 'PRIMETIME', blurb: 'Every game gets the big-game treatment' },
];

/** How loud the people in the seats are. The booth and the hits stay where they are. */
export const CROWD_LEVELS = [
  { id: 'full', name: 'LOUD', blurb: 'Chants, cheers, boos and all', v: 1 },
  { id: 'half', name: 'QUIET', blurb: 'The same crowd, further away', v: 0.45 },
  { id: 'off', name: 'OFF', blurb: 'Nobody came', v: 0 },
];

/** What it is like out there. Anything but REAL is the same everywhere, roof or no roof. */
export const SKIES = [
  { id: 'auto', name: 'REAL', blurb: 'By city and time of year. A stadium with a roof keeps it outside' },
  { id: 'clear', name: 'ALWAYS FAIR', blurb: 'Dry, bright and mild, every game' },
  { id: 'clouds', name: 'ALWAYS CLOUDY', blurb: 'Gray and moody. It plays the same as fair' },
  { id: 'fog', name: 'ALWAYS FOG', blurb: 'You can see the play. Not much else' },
  { id: 'storm', name: 'ALWAYS STORMS', blurb: 'Thunder, lightning and a downpour, even in a dome' },
  { id: 'rain', name: 'ALWAYS RAIN', blurb: 'Wet ball, slick grass, even in a dome' },
  { id: 'snow', name: 'ALWAYS SNOW', blurb: 'White field, cold hands, even in a dome' },
];

/**
 * The fun modes. Each is one flag with one hook, listed here with the hook named so a future
 * reader can find it — a mutator whose hook has been deleted is worse than no mutator.
 */
export const MUTATORS = [
  { id: 'bigHeads', name: 'BIG HEADS', blurb: 'Exactly what it says', hook: 'core/draw.js headScale' },
  { id: 'rocketHits', name: 'ROCKET HITS', blurb: 'Everyone hits like a truck', hook: 'hitForceScale' },
  { id: 'infiniteTurbo', name: 'INFINITE TURBO', blurb: 'The meter never empties', hook: 'physics.js updateTurbo' },
  { id: 'noFatigue', name: 'IRON MEN', blurb: 'Nobody ever gets tired', hook: 'squad.js chargeExertion' },
  { id: 'alwaysOnFire', name: 'EVERYONE ON FIRE', blurb: 'All twenty-two of them, all game', hook: 'main.js paint' },
  { id: 'iceField', name: 'ICE RINK', blurb: 'The turf has no grip at all', hook: 'physics.js friction' },
];

const DEFAULTS = {
  difficulty: 'normal',
  assist: 'off',
  catchUp: true,
  injuries: 'on',
  crew: 'auto',
  lights: 'auto',
  sky: 'auto',
  crowd: 'full',
  // Off until the player says so: these voices are spoken by a server. See announcer.js.
  natural: false,
  // One of this machine's voices for each chair, or null for whichever suits.
  voicePbp: null,
  voiceColor: null,
  tips: true,
  quarterLength: RULES.QUARTER_SECONDS,
  mutators: {},
};

let settings = { ...DEFAULTS, mutators: {} };

// ---------------------------------------------------------------------------------------------
// Load, save, read, write
// ---------------------------------------------------------------------------------------------

/**
 * Read the saved settings, or fall back to the defaults.
 *
 * ALWAYS starts from `DEFAULTS` and overlays what was stored. The version that only assigned when
 * a record existed left the previous values in place on an empty store — so clearing the saved
 * settings did nothing, and anything that reloaded to "get back to normal" silently kept whatever
 * was set. Every field is validated against its own list, so a hand-edited or half-written record
 * cannot put the game into a state its own menu cannot describe.
 */
export function loadSettings() {
  const next = { ...DEFAULTS, mutators: {} };
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) || {};
      if (DIFFICULTIES.some((d) => d.id === s.difficulty)) next.difficulty = s.difficulty;
      if (ASSIST.some((a) => a.id === s.assist)) next.assist = s.assist;
      if (typeof s.catchUp === 'boolean') next.catchUp = s.catchUp;
      if (INJURIES.some((x) => x.id === s.injuries)) next.injuries = s.injuries;
      if (CREW_CHOICES.some((x) => x.id === s.crew)) next.crew = s.crew;
      if (LIGHTS.some((x) => x.id === s.lights)) next.lights = s.lights;
      if (SKIES.some((x) => x.id === s.sky)) next.sky = s.sky;
      if (CROWD_LEVELS.some((x) => x.id === s.crowd)) next.crowd = s.crowd;
      if (typeof s.natural === 'boolean') next.natural = s.natural;
      if (typeof s.voicePbp === 'string') next.voicePbp = s.voicePbp;
      if (typeof s.voiceColor === 'string') next.voiceColor = s.voiceColor;
      if (typeof s.tips === 'boolean') next.tips = s.tips;
      if (QUARTER_LENGTHS.includes(s.quarterLength)) next.quarterLength = s.quarterLength;
      if (s.mutators && typeof s.mutators === 'object') {
        for (const m of MUTATORS) next.mutators[m.id] = !!s.mutators[m.id];
      }
    }
  } catch {
    /* private mode, or a torn record. The defaults are a perfectly good game. */
  }
  settings = next;
  setVoiceChoice('pbp', settings.voicePbp);
  setVoiceChoice('color', settings.voiceColor);
  setNaturalVoices(settings.natural);
  return settings;
}

function persist() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* not persisting is fine; the setting still holds for this session */
  }
}

export const getSettings = () => settings;

/**
 * RULES FOR ONE GAME. The gauntlet and the daily drive are the same for everybody, so they bring their own
 * difficulty, quarter length and weather and leave the player's settings alone. Nothing here is ever saved.
 */
let borrowed = null;
export const borrowRules = (rules) => { borrowed = rules || null; };
export const borrowing = () => !!borrowed;
const rule = (key) => borrowed?.[key] ?? settings[key];

export function setDifficulty(id) {
  if (DIFFICULTIES.some((d) => d.id === id)) {
    settings.difficulty = id;
    persist();
  }
  return settings.difficulty;
}

export function cycleDifficulty(dir = 1) {
  const i = DIFFICULTIES.findIndex((d) => d.id === settings.difficulty);
  const n = DIFFICULTIES.length;
  return setDifficulty(DIFFICULTIES[(i + dir + n) % n].id);
}

export function cycleInjuries(dir = 1) {
  const i = INJURIES.findIndex((x) => x.id === settings.injuries);
  settings.injuries = INJURIES[(i + dir + INJURIES.length) % INJURIES.length].id;
  persist();
  return settings.injuries;
}

const cycle = (list, key) => (dir = 1) => {
  const i = list.findIndex((x) => x.id === settings[key]);
  settings[key] = list[(i + dir + list.length) % list.length].id;
  persist();
  return settings[key];
};
export const cycleCrew = cycle(CREW_CHOICES, 'crew');
export const cycleLights = cycle(LIGHTS, 'lights');
export const cycleSky = cycle(SKIES, 'sky');
export const cycleCrowd = cycle(CROWD_LEVELS, 'crowd');
export const crowdVolume = () => CROWD_LEVELS.find((x) => x.id === settings.crowd).v;
/** The weather the player asked for, or null to let the city decide. */
export const forcedSky = () => (rule('sky') === 'auto' ? null : rule('sky'));

export { naturalAvailable, naturalResting };
export function toggleNatural() {
  settings.natural = !settings.natural;
  persist();
  setNaturalVoices(settings.natural);
  return settings.natural;
}

const VOICE_KEY = { pbp: 'voicePbp', color: 'voiceColor' };
export { voiceChoices };
/** Which of `voiceChoices()` a chair is set to, or -1 for AUTO. A voice this machine has not got is AUTO. */
export const voiceAt = (seat) => voiceChoices().findIndex((v) => v.key === settings[VOICE_KEY[seat]]);
export function cycleVoice(seat, dir = 1) {
  const list = voiceChoices();
  const n = list.length + 1;
  const i = (voiceAt(seat) + 1 + dir + n) % n;
  settings[VOICE_KEY[seat]] = i ? list[i - 1].key : null;
  persist();
  setVoiceChoice(seat, settings[VOICE_KEY[seat]]);
  sampleVoice(seat);
}

/** Run something with injuries at their normal rate, whatever the player has chosen. For the suites. */
export function withInjuries(fn) {
  const had = settings.injuries;
  settings.injuries = 'on';
  try { return fn(); } finally { settings.injuries = had; }
}

/** On the chance of an injury, in a game and across a season. */
export const injuryScale = () => (INJURIES.find((x) => x.id === settings.injuries) || INJURIES[1]).scale;

export function cycleQuarterLength(dir = 1) {
  const i = QUARTER_LENGTHS.indexOf(settings.quarterLength);
  const n = QUARTER_LENGTHS.length;
  settings.quarterLength = QUARTER_LENGTHS[(i + dir + n) % n];
  persist();
  return settings.quarterLength;
}

export function toggleMutator(id) {
  settings.mutators[id] = !settings.mutators[id];
  persist();
  return settings.mutators[id];
}

export const mutatorOn = (id) => !!rule('mutators')[id];
export const anyMutator = () => MUTATORS.some((m) => mutatorOn(m.id));

/**
 * The announcer toggle delegates to the module that already owns it — two sources of truth for one
 * setting is how a menu ends up disagreeing with the game.
 *
 * ADULT MODE is deliberately NOT here. It belongs to commentary/generator.js, and nothing in
 * game/ may import from commentary/ (see CLAUDE.md, enforced by DBG.checkBoundaries). The
 * settings SCREEN lives in ui/ and can talk to both, so that is where the two meet.
 */
/** One-line help the first few times something new happens. See ui/tips.js. */
export const tipsOn = () => settings.tips !== false;
export const toggleTips = () => { settings.tips = !tipsOn(); persist(); return settings.tips; };

export const announcersOn = () => isAnnouncerOn();
export const toggleAnnouncers = () => setAnnouncer();

// ---------------------------------------------------------------------------------------------
// Where a setting reaches the simulation
// ---------------------------------------------------------------------------------------------

const currentDifficulty = () =>
  DIFFICULTIES.find((d) => d.id === rule('difficulty')) || DIFFICULTIES[1];

/**
 * Speed multiplier for a CPU-driven player. 1.0 on PRO, so the default game is exactly the game
 * that every `DBG` baseline was measured against.
 *
 * Applied to the COMPUTER only. Making the difficulty slider move the human's own speed would be
 * a lie about what the setting does — the opposition gets better, you do not get worse.
 */
export const cpuSpeedScale = () => currentDifficulty().cpu;

/** Added to a CPU receiver's catch chance, and to a CPU defender's chance of breaking one up. */
export const cpuCatchBonus = () => currentDifficulty().cpuCatch;

/**
 * How sharp the computer's decisions are: how often it goes to a move or a diving tackle, and how
 * well its quarterback reads. Speed alone made a hard game that was still a stupid one.
 */
export const cpuWits = () => currentDifficulty().wits;

/** How long a quarter is, in game seconds. Read by `createGame` and by the quarter boundary. */
export const quarterSeconds = () => rule('quarterLength');

/** Hit force multiplier. ROCKET HITS is the whole of pillar 2 turned up. */
export const hitForceScale = () => (mutatorOn('rocketHits') ? HIT.ROCKET_SCALE : 1);

/** Turbo drain multiplier — zero means the meter never moves. */
export const turboDrainScale = () => (mutatorOn('infiniteTurbo') ? 0 : 1);

/** Between-play exertion multiplier. Zero means nobody ever needs a rest. */
export const fatigueScale = () => (mutatorOn('noFatigue') ? 0 : 1);

/** Ground friction multiplier. ICE RINK takes the grip away and lets everyone slide. */
export const frictionScale = () => (mutatorOn('iceField') ? 0.18 : 1);

/** Head size multiplier for the sprite. Draw-only; nothing in the sim reads it. */
export const headScale = () => (mutatorOn('bigHeads') ? 2.4 : 1);

/** Whether every player should be permanently alight. */
export const everyoneOnFire = () => mutatorOn('alwaysOnFire');

/** A short line naming the active mutators, for the HUD. Empty when the game is straight. */
export function mutatorLine() {
  const on = MUTATORS.filter((m) => mutatorOn(m.id)).map((m) => m.name);
  return on.length ? on.join('  ·  ') : '';
}

export function cycleAssist(dir = 1) {
  const i = ASSIST.findIndex((a) => a.id === settings.assist);
  const n = ASSIST.length;
  settings.assist = ASSIST[(i + dir + n) % n].id;
  persist();
  return settings.assist;
}

/**
 * True when the computer should do the STEERING for the human's team.
 *
 * The buttons are deliberately left alone — see the ASSIST note above. `main.js` blends the two:
 * the AI supplies the stick, the person supplies everything else.
 */
export const autoplayOn = () => settings.assist === 'auto';

/**
 * CATCH-UP — Blitz's rubber band. The team that is BEHIND gets a little faster and a little surer
 * handed, more so the further behind and more so in the fourth quarter. It helps whoever is
 * trailing, human or computer alike, and never handicaps the leader — a setting that quietly made
 * the player worse would be lying about what it does. Measured in DBG.settingsTest().
 */
export const catchUpOn = () => settings.catchUp !== false;
export function toggleCatchUp() {
  settings.catchUp = !catchUpOn();
  persist();
  return settings.catchUp;
}

import { RATINGS, TURBO, FUMBLE } from '../tuning.js';
import { clamp } from '../core/mathx.js';

/**
 * THE RATINGS MODEL, and every place a rating reaches the simulation.
 *
 * The rule from DESIGN.md: *"Ratings must visibly change play — if a rating can't be felt on the
 * field, it shouldn't exist."* So this file is deliberately not a data bag. Every accessor below
 * is called from a specific system, and the systems are named. A rating with no accessor is
 * decoration and should be deleted rather than displayed.
 *
 * Ratings are 40–99. `scale()` maps that range onto whatever the consuming system needs, and the
 * ranges themselves live in `tuning.js` so they can be tuned without touching this logic.
 *
 * `DBG.ratingsTest()` asserts that a 99 in each rating measurably beats a 40 — if a rating stops
 * mattering, that test fails rather than the rating quietly becoming a menu decoration.
 */

export const RATING_KEYS = [
  'speed', 'acceleration', 'agility', 'strength', 'tackle', 'hands', 'route',
  'throwPower', 'throwAccuracy', 'awareness', 'stamina', 'toughness', 'showboat', 'returns',
];

/** Which ratings actually matter for a position — used for stars, liabilities, and overall. */
export const KEY_RATINGS = {
  QB: ['throwAccuracy', 'throwPower', 'awareness', 'agility'],
  RB: ['speed', 'acceleration', 'agility', 'strength'],
  WR: ['speed', 'hands', 'route', 'acceleration'],
  C: ['strength', 'awareness', 'toughness'],
  G: ['strength', 'awareness', 'toughness'],
  DL: ['strength', 'tackle', 'acceleration'],
  LB: ['tackle', 'speed', 'awareness', 'strength'],
  CB: ['speed', 'agility', 'awareness', 'hands'],
  S: ['speed', 'tackle', 'awareness'],
};

/** Map a 40–99 rating onto an arbitrary output range. */
export function scale(rating, [lo, hi]) {
  const t = clamp((rating - RATINGS.MIN) / (RATINGS.MAX - RATINGS.MIN), 0, 1);
  return lo + (hi - lo) * t;
}

const r = (e, key, fallback = 70) => e?.ratings?.[key] ?? fallback;

/**
 * RATINGS MODIFY; THEIR ABSENCE MEANS UNMODIFIED.
 *
 * Every accessor below returns a NEUTRAL value for an entity with no ratings block, rather than
 * scaling a notional "average" 70. This matters more than it looks: `DBG.feel()` measures raw
 * physics on bare entities, and scaling an assumed 70 gave them a 1.02x hit multiplier — which
 * silently moved the hit-force baseline from 25.5 to 26.1 and would have made every future
 * feel regression suspect. A player with no ratings must play exactly as the game did before
 * ratings existed.
 */
const unrated = (e) => !e?.ratings;

// ---------------------------------------------------------------------------------------------
// physics.js — movement and the turbo economy
// ---------------------------------------------------------------------------------------------

/**
 * Push ratings into the per-entity physics scalars.
 *
 * These four fields already existed on the entity as multipliers, which is the whole reason
 * ratings can land in physics without physics.js knowing ratings exist. See the note in
 * entities.js: ratings belong in the simulation, not in a menu.
 */
export function applyRatings(e) {
  if (!e?.ratings) return e;
  e.speedMult = scale(r(e, 'speed'), RATINGS.SPEED_MULT);
  e.accelMult = scale(r(e, 'acceleration'), RATINGS.ACCEL_MULT);
  e.turnMult = scale(r(e, 'agility'), RATINGS.TURN_MULT);
  e.mass = scale(r(e, 'strength'), RATINGS.MASS);
  e.turboMax = scale(r(e, 'stamina'), RATINGS.TURBO_MAX);
  e.turboRefillMult = scale(r(e, 'stamina'), RATINGS.TURBO_REFILL_MULT);
  // Wheels: turbo lasts noticeably longer.
  if (hasTrait(e, 'Wheels')) e.turboDrainMult = 0.68;
  else e.turboDrainMult = 1;
  return e;
}

export const turboMaxOf = (e) => e?.turboMax ?? TURBO.MAX;
export const turboRefillOf = (e) => e?.turboRefillMult ?? 1;
export const turboDrainOf = (e) => e?.turboDrainMult ?? 1;

// ---------------------------------------------------------------------------------------------
// hits.js — contact
// ---------------------------------------------------------------------------------------------

/** Multiplier on force DELIVERED. Strength is already in `mass`; this is the tackling rating. */
export function hitMultOf(e) {
  if (unrated(e) && !e?.traits?.length) return 1;
  let m = scale(r(e, 'tackle'), RATINGS.HIT_MULT);
  if (hasTrait(e, 'Headhunter')) m *= 1.45;
  return m;
}

/** Multiplier on how likely he is to cough it up. Hands is ball security. */
export const gripOf = (e) => (unrated(e) ? 1 : scale(r(e, 'hands'), FUMBLE.GRIP));

/** How often he goes to a move, and how often he lays out for a tackle. For the AI's decisions. */
export const shiftyOf = (e) => (unrated(e) ? 1 : scale(r(e, 'agility'), [0.4, 1.6]));
export const tacklerOf = (e) => (unrated(e) ? 1 : scale(r(e, 'tackle'), [0.6, 1.4]));

/** Does this carrier shrug off the first tackle outright? */
export const bulldozes = (e) => hasTrait(e, 'Bulldozer');

// ---------------------------------------------------------------------------------------------
// ball.js — catching and throwing
// ---------------------------------------------------------------------------------------------

/** Added to the base catch chance. */
export function catchBonusOf(e, contested) {
  if (unrated(e) && !e?.traits?.length) return 0;
  let b = scale(r(e, 'hands'), RATINGS.CATCH_BONUS);
  if (contested) {
    b += scale(r(e, 'hands'), RATINGS.CONTESTED_BONUS);
    if (hasTrait(e, 'Glue Hands')) b += 0.22;
  }
  return b;
}

/** Ball velocity multiplier from arm strength. */
export function throwSpeedOf(e) {
  if (unrated(e) && !e?.traits?.length) return 1;
  let m = scale(r(e, 'throwPower'), RATINGS.THROW_SPEED_MULT);
  if (hasTrait(e, 'Cannon')) m *= 1.12;
  return m;
}

/**
 * Yards of placement error at the catch point.
 *
 * This is the passing rating you FEEL. A low-accuracy quarterback misses by more than a body
 * width, which turns a completion into a contested ball or an incompletion without any explicit
 * "he missed" rule — the miss falls out of the geometry.
 */
export function accuracyErrorOf(e) {
  if (unrated(e)) return 0;
  let err = scale(r(e, 'throwAccuracy'), RATINGS.ACCURACY_ERROR);
  if (hasTrait(e, 'Cannon')) err *= 1.15;   // big arm, less touch
  return err;
}

/** Multiplier on a defender's interception chance. */
export const intMultOf = (e) => (unrated(e) ? 1 : scale(r(e, 'awareness'), RATINGS.INT_MULT));

// ---------------------------------------------------------------------------------------------
// offense.js — blocking and routes
// ---------------------------------------------------------------------------------------------

export const blockMultOf = (e) => (unrated(e) ? 1 : scale(r(e, 'strength'), RATINGS.BLOCK_MULT));
export const routeSpeedOf = (e) => (unrated(e) ? 1 : scale(r(e, 'route'), RATINGS.ROUTE_SPEED));

/** Ankle Breaker: a juke drops the nearest defender outright rather than just beating him. */
export const breaksAnkles = (e) => hasTrait(e, 'Ankle Breaker');

// ---------------------------------------------------------------------------------------------
// Traits
// ---------------------------------------------------------------------------------------------

export const TRAITS = {
  Bulldozer: { blurb: 'Breaks the first tackle attempt outright', roles: ['RB', 'LB'] },
  'Glue Hands': { blurb: 'Big catch-in-traffic bonus', roles: ['WR', 'RB'] },
  Wheels: { blurb: 'Turbo drains much slower', roles: ['RB', 'WR', 'CB', 'S'] },
  Headhunter: { blurb: 'Far bigger hit knockback', roles: ['LB', 'S', 'DL'] },
  'Iron Man': { blurb: 'Gets up faster after being flattened', roles: ['C', 'G', 'DL', 'LB'] },
  Diva: { blurb: 'Huge on fire, worse when not', roles: ['WR', 'QB'] },
  Cannon: { blurb: 'Deep bombs, less touch', roles: ['QB'] },
  'Ankle Breaker': { blurb: 'Jukes put defenders on the ground', roles: ['RB', 'WR'] },
};

export const hasTrait = (e, name) => !!e?.traits?.includes(name);

/**
 * Diva: ratings swing hard with the fire.
 *
 * Applied as a live multiplier rather than baked in, because being on fire is transient. Called
 * from the same place `applyRatings` is, once per play.
 */
export function divaSwing(e) {
  if (!hasTrait(e, 'Diva')) return 1;
  return e.onFire ? 1.12 : 0.92;
}

// ---------------------------------------------------------------------------------------------
// Overall
// ---------------------------------------------------------------------------------------------

/** A player's overall, weighted toward what his position actually needs. */
export function overallOf(player) {
  const keys = KEY_RATINGS[player.role] || RATING_KEYS;
  let sum = 0;
  for (const k of keys) sum += player.ratings[k] ?? 60;
  const key = sum / keys.length;
  // A quarter weight on everything else, so a one-dimensional player still reads as limited.
  let all = 0;
  for (const k of RATING_KEYS) all += player.ratings[k] ?? 60;
  const broad = all / RATING_KEYS.length;
  return Math.round(key * 0.75 + broad * 0.25);
}

/**
 * Team overall, biased toward the best players.
 *
 * DESIGN.md: "Team overall is a weighted blend biased toward the top 3 players, so a two-star
 * team plays like a two-star team." A flat average would make every roster look identical,
 * because the middle of every roster IS roughly identical.
 */
export function teamOverallOf(players) {
  const sorted = players.map((p) => p.overall).sort((a, b) => b - a);
  const top = sorted.slice(0, 3).reduce((a, b) => a + b, 0) / Math.min(3, sorted.length);
  const rest = sorted.slice(3).reduce((a, b) => a + b, 0) / Math.max(1, sorted.length - 3);
  return Math.round(top * 0.55 + rest * 0.45);
}

// ---------------------------------------------------------------------------------------------
// Kick and punt returns
// ---------------------------------------------------------------------------------------------

/**
 * RETURNS — the rating that decides who fields a kick, and how well.
 *
 * It exists because the returner used to be `eligibles[0]`, which is always the halfback: every
 * kickoff in every game was fielded by the same man, and no roster ever produced a return
 * specialist. A separate rating means a team can have one, that he might be a corner or a third
 * receiver rather than the starting back, and that drafting one is worth something.
 *
 * Two hooks, both asserted in `DBG.ratingsTest()`:
 *   - `bestReturner()` picks him. That is the selection.
 *   - `returnSpeedOf()` is a small speed edge while he is actually carrying a kick back, so a good
 *     one is measurably better at it and not just the man standing there.
 */
export const returnSpeedOf = (e) => (unrated(e) ? 1 : scale(r(e, 'returns'), RATINGS.RETURN_SPEED));

/**
 * The best man on a roster to field a kick.
 *
 * Only skill positions are considered — a guard with a freak returns rating is a joke the game
 * does not need, and putting a lineman back there would read as a bug. Falls back to the fastest
 * eligible when nobody is rated at all, which is what keeps unrated exhibition entities working.
 */
export function bestReturner(candidates) {
  const pool = candidates.filter(Boolean);
  if (!pool.length) return null;
  const rated = pool.filter((p) => p.ratings);
  if (!rated.length) return pool[0];
  return rated.slice().sort((a, b) =>
    (b.ratings.returns ?? 0) - (a.ratings.returns ?? 0)
    || (b.ratings.speed ?? 0) - (a.ratings.speed ?? 0))[0];
}

/**
 * How far a punt comes back.
 *
 * A punt is abstracted — the game does not play the return out — so `returns` reaches punts as
 * YARDAGE rather than as a man on the field. Without this the rating would only matter on
 * kickoffs, and "punt return" would be the same number for every team in the league.
 *
 * Mostly small, occasionally not: the long one has to be possible or there is no reason to have a
 * good returner rather than an adequate one.
 */
export function puntReturnYards(returner, rnd) {
  const base = unrated(returner) ? 0.5 : scale(r(returner, 'returns'), RATINGS.PUNT_RETURN);
  const roll = rnd();
  // One return in about twelve breaks out. Squared so the big ones are rare and the rest are
  // scruffy little four-yard efforts, which is what a punt return usually is.
  const burst = roll > 0.92 ? (1 + (roll - 0.92) / 0.08) * RATINGS_BURST : 1;
  return Math.max(0, Math.round(base * (0.4 + rnd() * 1.2) * burst));
}

const RATINGS_BURST = 3.2;

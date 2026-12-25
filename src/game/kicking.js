import { KICK, STADIUM, FIELD } from '../tuning.js';
import { clamp } from '../core/mathx.js';

/**
 * THE FIELD GOAL AS PHYSICS — pure functions, no state, no canvas.
 *
 * Kept out of main.js for the same reason physics.js is: so `DBG.kickTest()` can drive it headless
 * and assert on it. Everything here answers one of four questions: how hard does this kicker have
 * to hit it, how much does the target sway, where does the ball go, and what happened at the posts.
 *
 * World space as everywhere else: the offense attacks +y, the posts stand on the far end line.
 */

export const GOAL_Y = FIELD.Y_MAX;
export const GOAL_X = FIELD.WIDTH / 2;
const HALF = STADIUM.POST_WIDTH / 2;
const NO_WIND = { x: 0, y: 0 };
const lerp = (a, b, t) => a + (b - a) * t;

/** How far this kicker's leg reaches: a perfect strike at full power, no wind, just clearing. */
export function rangeOf(kicker) {
  const p = kicker?.kicking?.power ?? 70;
  return lerp(KICK.RANGE_MIN, KICK.RANGE_MAX, clamp((p - 40) / 59, 0, 1));
}

/** One step of flight. Wind is an acceleration, so it bends the ball rather than shoving it. */
export function stepBall(b, dt, wind = NO_WIND, hook = 0) {
  b.vx += (wind.x + hook) * dt;
  b.vy += wind.y * dt;
  b.vz -= KICK.GRAVITY * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
}

/**
 * Launch velocity at leg speed `v`, pointed at `aimX` on the goal plane. The aim is where the ball
 * would cross in still air — the player has to allow for the wind himself.
 */
export function launch(fromX, fromY, aimX, v) {
  const c = Math.cos(KICK.LAUNCH_ANGLE);
  const s = Math.sin(KICK.LAUNCH_ANGLE);
  const dx = aimX - fromX;
  const dy = GOAL_Y - fromY;
  const flat = Math.hypot(dx, dy) || 1;
  return { x: fromX, y: fromY, z: KICK.TEE_Z, vx: (v * c * dx) / flat, vy: (v * c * dy) / flat, vz: v * s };
}

/**
 * Fly a ball until it reaches the goal plane. Returns where it crossed, or null if it came down
 * first. `onStep` lets a caller watch the flight.
 */
export function flyToPlane(b, wind = NO_WIND, hook = 0, dt = 1 / 120) {
  let t = 0;
  for (let i = 0; i < 2400; i++) {
    const px = b.x;
    const py = b.y;
    const pz = b.z;
    stepBall(b, dt, wind, hook);
    t += dt;
    if (b.y >= GOAL_Y) {
      const k = (GOAL_Y - py) / (b.y - py || 1);
      return { x: px + (b.x - px) * k, z: pz + (b.z - pz) * k, t };
    }
    if (b.z <= 0 || b.vy <= 0) return null;
  }
  return null;
}

/**
 * The slowest leg speed that clears the bar from here, in this wind. Height at the goal plane only
 * ever rises with speed at a fixed launch angle, so a bisection finds it.
 */
export function speedToClear(fromX, fromY, wind = NO_WIND) {
  const clears = (v) => {
    const c = flyToPlane(launch(fromX, fromY, GOAL_X, v), wind);
    return c && c.z >= STADIUM.CROSSBAR_Z + KICK.CLEAR_MARGIN;
  };
  let lo = 1;
  let hi = 140;
  if (!clears(hi)) return Infinity;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (clears(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

const legCache = new Map();
/** Full-power leg speed for a kicker: exactly what clears the bar from the far end of his range. */
export function legSpeed(kicker) {
  const range = rangeOf(kicker);
  const key = range.toFixed(2);
  if (!legCache.has(key)) legCache.set(key, speedToClear(GOAL_X, GOAL_Y - range));
  return legCache.get(key);
}

/** A gust for this kick. A quarter of kicks are calm; the rest blow somewhere between a breath and a gale. */
export function rollWind(rnd, much = 1) {
  // `much` is the weather: 0 under a roof, more than 1 where it always blows.
  if (rnd() < KICK.WIND_CALM_ODDS / Math.max(1, much) || !much) return { x: 0, y: 0, mph: 0 };
  const x = (rnd() * 2 - 1) * KICK.WIND_MAX * much;
  const y = (rnd() * 2 - 1) * KICK.WIND_ALONG_MAX * much;
  return { x, y, mph: Math.round(Math.hypot(x, y) * KICK.MPH_PER_ACCEL) };
}

/**
 * Everything fixed about one attempt: how much ring it needs, how wide the sweet band is, how much
 * the target sways. Computed once, at the lineup.
 */
export function planKick(kicker, fromX, fromY, wind = NO_WIND) {
  const distance = GOAL_Y - fromY;
  const vMax = legSpeed(kicker);
  const vNeed = speedToClear(fromX, fromY, wind);
  const far = clamp((distance - KICK.NEAR_DIST) / (KICK.FAR_DIST - KICK.NEAR_DIST), 0, 1);
  const acc = kicker?.kicking?.accuracy ?? 70;
  const steady = 1 - clamp((acc - 40) / 59, 0, 1) * KICK.ACCURACY_STEADY;
  return {
    distance,
    fromX,
    fromY,
    vMax,
    // Fraction of a full ring this kick needs. Over 1 means out of his range, in this wind.
    //
    // The ring is the ENERGY of the strike, not the speed — see `strike`. Distance grows with the
    // square of speed, so a ring mapped to speed put every kick in its top third (a 20-yarder
    // needed 64% of it, a 55-yarder 97%) and short and long attempts asked the same question.
    need: (vNeed / vMax) ** 2,
    band: lerp(KICK.BAND_NEAR, KICK.BAND_FAR, far),
    sway: (KICK.SWAY_BASE + KICK.SWAY_PER_YD * distance) * steady,
    period: lerp(KICK.SWAY_PERIOD_NEAR, KICK.SWAY_PERIOD_FAR, far),
    // A right-footed kicker's mis-hit hooks LEFT, which is toward smaller x.
    hookSide: kicker?.foot === 'L' ? 1 : -1,
  };
}

/**
 * Where the swaying target is, relative to wherever it has been steered. Two sines at an awkward
 * ratio, so it never settles into a rhythm you can just count — and it widens as the ring fills.
 */
export function swayAt(plan, t, fill = 0) {
  const w = (Math.PI * 2) / plan.period;
  const amp = plan.sway * (1 + KICK.HOLD_SHAKE * fill);
  return amp * (Math.sin(w * t) * 0.78 + Math.sin(w * 2.37 * t + 1.3) * 0.32);
}

/**
 * WHAT THE BOOTH COULD SAY about a kicker before a try from `distance`: { tag, x, n, today }, or null when he has done
 * nothing to brag about. `season` is every try he has had this year, oldest first, as yards: minus for a miss; `today`
 * the same for this game. It has to be true, or it is not a jinx, only a mistake.
 */
export function claimFor(season, today, distance, rnd = Math.random) {
  const J = KICK.JINX;
  const all = [...season, ...today];
  const out = [];
  const misses = all.filter((k) => k < 0).length;
  if (all.length >= J.SAMPLE && !misses) out.push({ tag: 'jPerfect', n: all.length });
  // The longest distance he is spotless from inside, as long as this one is inside it too.
  const x = J.FROM.find((d) => d > Math.round(distance) && all.filter((k) => Math.abs(k) < d).length >= J.SAMPLE && !all.some((k) => k < 0 && -k < d));
  if (x) out.push({ tag: 'jUnder', x, n: all.length }, { tag: 'jUnder', x, n: all.length });
  const run = all.length - 1 - all.findLastIndex((k) => k < 0);
  if (misses && run > J.SAMPLE) out.push({ tag: 'jRow', n: run });
  if (today.length > 1 && today.every((k) => k > 0)) out.push({ tag: 'jToday', today: today.length });
  return out[Math.floor(rnd() * out.length)] || null;
}
/** The same kick, once somebody has said it. */
export const jinxed = (plan) => ({ ...plan, sway: plan.sway * KICK.JINX.SWAY, band: plan.band * KICK.JINX.BAND });

/** Strike it. Returns the ball and the hook a sailed kick carries. */
export function strike(plan, aimX, fill) {
  // The ring is energy, so speed goes as its square root. See `need` in planKick.
  const ball = launch(plan.fromX, plan.fromY, aimX, plan.vMax * Math.sqrt(clamp(fill, 0, 1)));
  const over = Math.max(0, fill - (plan.need + plan.band));
  return { ball, hook: over * KICK.HOOK_ACCEL * plan.hookSide };
}

/**
 * What happened at the goal plane. Returns either a verdict, or a DOINK to be resolved by a coin —
 * the woodwork is the one place the game is allowed to be unfair.
 */
export function judgeCrossing(x, z) {
  const off = x - GOAL_X;
  const inside = Math.abs(off) < HALF;
  const side = off < 0 ? 'LEFT' : 'RIGHT';
  if (z < STADIUM.CROSSBAR_Z - KICK.BAR_HIT) {
    return { result: false, reason: inside ? 'SHORT' : `SHORT AND WIDE ${side}` };
  }
  if (inside && Math.abs(z - STADIUM.CROSSBAR_Z) <= KICK.BAR_HIT) return { doink: 'bar' };
  if (Math.abs(Math.abs(off) - HALF) <= KICK.POST_HIT) return { doink: side.toLowerCase() };
  if (inside) {
    return { result: true, reason: Math.abs(off) < HALF * 0.35 ? 'RIGHT DOWN THE MIDDLE' : 'IT IS GOOD' };
  }
  return { result: false, reason: `WIDE ${side}` };
}

/**
 * The whole kick in one call, for the tests and for the CPU's own estimate. `coin` decides doinks.
 */
export function simulateKick(plan, aimX, fill, wind = NO_WIND, coin = () => 0.5) {
  const { ball, hook } = strike(plan, aimX, fill);
  const c = flyToPlane(ball, wind, hook);
  if (!c) return { result: false, reason: 'SHORT', crossX: null };
  const j = judgeCrossing(c.x, c.z);
  if (j.doink) {
    const good = coin() < 0.5;
    return { result: good, reason: good ? 'DOINK... AND IT IS GOOD' : 'DOINK! NO GOOD', doink: j.doink, crossX: c.x, crossZ: c.z };
  }
  return { ...j, crossX: c.x, crossZ: c.z, t: c.t };
}

/**
 * Where the wind will put a ball aimed dead centre, so the CPU — and the tests — know how far
 * upwind to aim.
 */
export function windDrift(plan, wind) {
  const fill = Math.min(1, plan.need + plan.band * 0.5);
  const { ball } = strike(plan, GOAL_X, fill);
  const c = flyToPlane(ball, wind, 0);
  return c ? c.x - GOAL_X : 0;
}

/**
 * The CPU's kick: aim upwind of the middle by however much the wind will carry it, release in the
 * middle of the band, and blur both by how good it is. A computer that "misses" by rolling a number
 * is not kicking; this one misses because its hands were off.
 */
export function cpuKick(plan, wind, skill, rnd) {
  const sloppy = 1 - clamp(skill, 0, 1);
  // A long kick is a longer lever: the same mis-hit is further off at the posts.
  const lever = plan.distance / 40;
  const aim = GOAL_X - windDrift(plan, wind) + (rnd() * 2 - 1) * sloppy * KICK.CPU_AIM_ERR * lever;
  const fill = clamp(plan.need + plan.band * 0.5 + (rnd() * 2 - 1) * sloppy * KICK.CPU_POWER_ERR, 0.05, 1);
  return { aim, fill };
}

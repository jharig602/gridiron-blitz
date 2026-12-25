import { BOOT, KICK, FIELD } from '../tuning.js';
import { clamp } from '../core/mathx.js';

/**
 * KICKOFFS AND PUNTS AS NUMBERS: pure functions, no state, no canvas, like game/kicking.js. A field goal is aimed at the
 * posts; these are aimed at a SPOT ON THE GROUND. How full the ring is says how far, the target says which way, and past
 * BOOT.CLEAN he has swung too hard and shanks it.
 *
 * World space from the KICKING side: he kicks toward +y and the other goal line is 100. main.js turns the field round
 * when it cuts to the man under the ball.
 */

const lerp = (a, b, t) => a + (b - a) * t;
const legOf = (spec) => clamp(((spec?.kicking?.power ?? 70) - 40) / 59, 0, 1);

/** How far a clean one goes, from his foot to the ground. */
export const reachOf = (kind, spec) => lerp(...BOOT[kind].REACH, legOf(spec));

/** Where one comes down: { x, y, hang, apex, carry, shank (0 to 1), aimX }. */
export function landing(plan, aimX, fill) {
  const f = clamp(fill, 0, 1);
  const shank = Math.max(0, (f - BOOT.CLEAN) / (1 - BOOT.CLEAN));
  const part = lerp(BOOT.SHORTEST, 1, Math.min(1, f / BOOT.CLEAN)) * (1 - BOOT.SHANK_LOSS * shank);
  const carry = plan.reach * part;
  const hang = lerp(BOOT.HANG_MIN, plan.hang, part ** BOOT.HANG_CURVE) * (1 - BOOT.SHANK_HANG * shank);
  const push = 0.5 * BOOT.WIND * hang * hang;
  return {
    x: aimX + plan.wind.x * push + shank * BOOT.HOOK * plan.hookSide,
    y: plan.fromY + carry + plan.wind.y * push,
    hang, carry, shank, aimX, apex: lerp(BOOT.APEX_MIN, BOOT.APEX, part),
  };
}

/** Everything fixed about one kick. `need` and `band` are the green part of the ring, as in planKick. */
export function planBoot(kind, spec, fromX, fromY, wind) {
  const K = BOOT[kind];
  const steady = 1 - clamp(((spec?.kicking?.accuracy ?? 70) - 40) / 59, 0, 1) * KICK.ACCURACY_STEADY;
  const plan = {
    kind, fromX, fromY, wind, reach: reachOf(kind, spec), hang: K.HANG,
    sway: BOOT.SWAY * steady, period: BOOT.SWAY_PERIOD, hookSide: spec?.foot === 'L' ? 1 : -1,
  };
  // GREEN is where he wants it: short of the goal line, or as far as he can hit it when that is nowhere near.
  let lo = null;
  let hi = null;
  for (let f = 0; f <= BOOT.CLEAN + 1e-6; f += 0.005) {
    const y = landing(plan, fromX, f).y;
    if (y >= 100 - K.GREEN[0] && lo == null) lo = f;
    if (y <= 100 - K.GREEN[1]) hi = f;
  }
  hi ??= BOOT.CLEAN;
  plan.pin = lo != null;
  lo = Math.max(0, Math.min(lo ?? 1, hi - (plan.pin ? BOOT.BAND_MIN : BOOT.BAND_FULL)));
  return { ...plan, need: lo, band: hi - lo, distance: landing(plan, fromX, hi).carry };
}

/** Where it is `t` seconds after it was hit. The wind and the hook work on it as it goes, so it bends. */
export function bootAt(plan, land, t) {
  const k = clamp(t / land.hang, 0, 1);
  return {
    x: plan.fromX + (land.aimX - plan.fromX) * k + (land.x - land.aimX) * k * k,
    y: plan.fromY + (land.y - plan.fromY) * k,
    z: 4 * land.apex * k * (1 - k) + 0.6 * (1 - k),
  };
}
/** The gravity that makes that flight, for whoever has to finish it. */
export const pullOf = (land) => (8 * land.apex) / (land.hang * land.hang);

/**
 * What becomes of it if nobody does anything: { what, at, x, t }. `at` is the yard line the receiving side starts from, as
 * they see it, and `t` is when it is over. 'live' has none of that: somebody has to go and catch it.
 */
export function outcomeOf(plan, land, rnd) {
  const K = BOOT[plan.kind];
  for (let k = 0; k <= 1; k += 0.02) {
    const p = bootAt(plan, land, k * land.hang);
    if (p.x > 0 && p.x < FIELD.WIDTH) continue;
    if (p.y >= 100) break;
    return { what: 'out', at: K.OUT ?? clamp(100 - p.y, 1, 99), x: clamp(p.x, 0, FIELD.WIDTH), y: p.y, t: k * land.hang };
  }
  if (land.y >= 100) return { what: 'touchback', at: K.TOUCHBACK, x: FIELD.WIDTH / 2, y: land.y, t: land.hang };
  if (100 - land.y > K.LET_GO) return { what: 'live', x: land.x, y: land.y, t: land.hang };
  // Too close to his own goal line for anybody to want it. Now it is up to the bounce.
  const y = land.y + lerp(...BOOT.ROLL, rnd());
  return y >= 100 ? { what: 'touchback', rolled: true, at: K.TOUCHBACK, x: FIELD.WIDTH / 2, y, t: land.hang + BOOT.ROLL_TIME }
    : { what: 'downed', at: clamp(100 - y, 1, 99), x: land.x, y, t: land.hang + BOOT.ROLL_TIME };
}

/** The computer's idea of a good one, and how close it comes to hitting it. */
export function cpuBoot(plan, skill, rnd) {
  const sloppy = 1 - clamp(skill, 0, 1);
  const off = () => rnd() * 2 - 1;
  const want = plan.need + plan.band * (plan.pin ? 0.5 : 0.75);
  const fill = clamp(want + off() * sloppy * BOOT.CPU_POWER_ERR, 0.05, 1);
  const mid = FIELD.WIDTH / 2;
  // Backed up against the goal line he goes for the corner. Anywhere else, just not at the same man every time.
  const spot = plan.kind === 'PUNT' && plan.pin ? mid + (rnd() < 0.5 ? -1 : 1) * (mid - BOOT.CPU_CORNER) : mid + off() * BOOT.CPU_SPREAD;
  const drift = landing(plan, spot, Math.min(fill, BOOT.CLEAN));
  return { fill, aim: spot - (drift.x - spot) + off() * sloppy * BOOT.CPU_AIM_ERR };
}

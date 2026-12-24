/** Small math helpers shared across modules. */

export const TAU = Math.PI * 2;

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sign = (v) => (v < 0 ? -1 : v > 0 ? 1 : 0);

/** Shortest signed angular distance from `from` to `to`, in (-PI, PI]. */
export function angleDiff(from, to) {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d <= -Math.PI) d += TAU;
  return d;
}

/**
 * Critically-damped spring toward a target. Never overshoots or oscillates, which is
 * exactly what a follow camera needs. `velRef` is a mutable `{ v }` carried across frames.
 */
export function smoothDamp(cur, target, velRef, smoothTime, dt, maxSpeed = Infinity) {
  smoothTime = Math.max(0.0001, smoothTime);
  const omega = 2 / smoothTime;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);

  let change = cur - target;
  const maxChange = maxSpeed * smoothTime;
  change = clamp(change, -maxChange, maxChange);
  const goal = cur - change;

  const temp = (velRef.v + omega * change) * dt;
  velRef.v = (velRef.v - omega * temp) * exp;

  let out = goal + (change + temp) * exp;
  // Kill the residual overshoot the approximation can leave behind.
  if (target - cur > 0 === out > target) {
    out = target;
    velRef.v = (out - target) / dt;
  }
  return out;
}

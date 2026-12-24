/**
 * Seeded PRNG. Rosters and stadium detail must be identical across sessions, so nothing
 * gameplay-facing may use Math.random() — take a stream from here instead.
 */

/** mulberry32 — small, fast, good enough distribution for content generation. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash a string into a 32-bit seed, so `stream('BUF-roster')` is stable and readable. */
export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A named random stream with the helpers content generation actually wants. */
export function stream(name) {
  const r = mulberry32(hashSeed(String(name)));
  return {
    next: r,
    float: (lo, hi) => lo + r() * (hi - lo),
    int: (lo, hi) => Math.floor(lo + r() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(r() * arr.length)],
    chance: (p) => r() < p,
    /** Bell-ish curve — good for ratings, where most players should be average. */
    bell: (lo, hi, tightness = 3) => {
      let s = 0;
      for (let i = 0; i < tightness; i++) s += r();
      return lo + (s / tightness) * (hi - lo);
    },
    shuffle: (arr) => {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
  };
}

/** Unseeded stream for pure visual noise (shake jitter, crowd sparkle) — never gameplay. */
export const cosmetic = {
  float: (lo, hi) => lo + Math.random() * (hi - lo),
  signed: (m) => (Math.random() * 2 - 1) * m,
};

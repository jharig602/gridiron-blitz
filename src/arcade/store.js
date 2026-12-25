/**
 * Where the gauntlet, the daily drive and the trophies are kept: one small record each. `pretend()` swaps in
 * memory for the tests, for the same reason season/persist.js has one.
 */
let fake = null;
export const pretend = () => { fake = new Map(); };
export const real = () => { fake = null; };
export function read(key, otherwise) {
  try {
    const raw = fake ? fake.get(key) : window.localStorage.getItem(`gridiron.${key}`);
    const v = raw && JSON.parse(raw);
    return v && typeof v === 'object' ? { ...otherwise, ...v } : { ...otherwise };
  } catch { return { ...otherwise }; }
}
export function write(key, value) {
  try {
    if (fake) fake.set(key, JSON.stringify(value));
    else if (value == null) window.localStorage.removeItem(`gridiron.${key}`);
    else window.localStorage.setItem(`gridiron.${key}`, JSON.stringify(value));
  } catch { /* private mode: this session only */ }
}

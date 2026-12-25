import { DAILY } from '../tuning.js';
import { TEAMS } from '../data/teams.js';
import { stream } from '../core/rng.js';
import { read, write } from './store.js';

/**
 * THE DAILY DRIVE. One situation a day, the same one for everybody, worked out from the date and nothing else:
 * there is no server. Three tries. How many it took is how many stars, and coming back the next day is a streak.
 */

/** The player's own date. It turns over at their midnight. */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const before = (key) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d - 1, 12)); };

/**
 * `ball` is who has it: yours, or theirs and you have to stop them. `down` is how far behind (ahead, when it is
 * theirs). `at` is yards from the offense's own goal line. Behind by five needs a touchdown; by two, a kick will do.
 */
const KINDS = [
  { id: 'drill', name: 'TWO-MINUTE DRILL', ball: 1, by: [4, 5], at: [20, 34], clock: [62, 80], tell: 'You need a touchdown.' },
  { id: 'kick', name: 'GET IN RANGE', ball: 1, by: [1, 2], at: [18, 30], clock: [36, 50], tell: 'A field goal wins it.' },
  { id: 'heave', name: 'ONE LAST HEAVE', ball: 1, by: [4, 5], at: [48, 60], clock: [12, 18], tell: 'There might be time for two plays.' },
  { id: 'fourth', name: 'FOURTH AND FOREVER', ball: 1, by: [4, 5], at: [44, 62], clock: [30, 45], fourth: [14, 24], tell: 'You need a touchdown, and this is the last down you get.' },
  { id: 'stand', name: 'GOAL LINE STAND', ball: 0, by: [4, 5], at: [84, 91], clock: [28, 40], tell: 'A field goal does them no good. Keep them out.' },
  { id: 'hold', name: 'HOLD ON', ball: 0, by: [4, 5], at: [34, 48], clock: [45, 60], tell: 'They need a touchdown. Do not give it to them.' },
];

export function challengeFor(key) {
  const rnd = stream(`daily-${key}`);
  const roll = ([lo, hi]) => Math.round(lo + rnd.next() * (hi - lo));
  const k = KINDS[Math.floor(rnd.next() * KINDS.length)];
  const you = Math.floor(rnd.next() * TEAMS.length);
  const them = (you + 1 + Math.floor(rnd.next() * (TEAMS.length - 1))) % TEAMS.length;
  const by = roll(k.by);
  const low = 10 + Math.floor(rnd.next() * 18);
  const [y, m, d] = key.split('-').map(Number);
  const weekend = [0, 6].includes(new Date(y, m - 1, d, 12).getDay());
  return {
    key, id: k.id, name: k.name, tell: k.tell, ball: k.ball, you, them, by,
    // Your score first.
    score: k.ball ? [low, low + by] : [low + by, low],
    at: roll(k.at), clock: roll(k.clock), toGo: k.fourth ? roll(k.fourth) : null, down: k.fourth ? 4 : 1,
    difficulty: weekend ? 'veteran' : 'normal',
    sky: ['auto', 'auto', 'auto', 'rain', 'snow', 'fog'][Math.floor(rnd.next() * 6)],
  };
}

/**
 * 'won', 'lost', or null while it is still going. Asked between plays. `g.score` is home first and you are home.
 */
export function verdict(c, g) {
  const [us, them] = g.score;
  if (c.ball) {
    if (us > them) return 'won';
    // The other side has it, or time is up.
    return g.possession !== 0 || g.phase === 'final' ? 'lost' : null;
  }
  if (them >= us) return 'lost';
  return g.possession === 0 || g.phase === 'final' ? 'won' : null;
}

const BLANK = { days: {}, streak: 0, best: 0, last: null };
export const log = () => read('daily', BLANK);
/** Today so far: { tries, stars } — stars is null until it is settled, 0 when it was not done. */
export const today = (key = dayKey()) => log().days[key] || { tries: 0, stars: null };
/** The streak as it stands: one that was not kept up yesterday is over. */
export function streak(key = dayKey()) { const l = log(); return l.last === key || l.last === before(key) ? l.streak : 0; }

/** One try is over. Practice after it is settled changes nothing. */
export function settle(key, won) {
  const l = log();
  const t = l.days[key] || { tries: 0, stars: null };
  if (t.stars != null) return t;
  t.tries++;
  if (won) t.stars = DAILY.TRIES + 1 - t.tries;
  else if (t.tries >= DAILY.TRIES) t.stars = 0;
  if (won) {
    l.streak = l.last === before(key) ? l.streak + 1 : 1;
    l.best = Math.max(l.best, l.streak);
    l.last = key;
  }
  l.days = Object.fromEntries(Object.entries({ ...l.days, [key]: t }).sort().slice(-60));
  write('daily', l);
  return t;
}

/** The last `n` days ending today, oldest first: stars, or null for a day not played. */
export function calendar(n, key = dayKey()) {
  const days = log().days;
  const out = [];
  for (let k = key, i = 0; i < n; i++, k = before(k)) out.unshift({ key: k, stars: days[k]?.stars ?? null });
  return out;
}

/** What goes on the clipboard. No spoilers, and nothing about the player. */
export function brag(key, where = '') {
  const t = today(key);
  const c = challengeFor(key);
  const stars = '★'.repeat(t.stars || 0) + '☆'.repeat(DAILY.TRIES - (t.stars || 0));
  const s = streak(key);
  return `GRIDIRON BLITZ daily drive ${key}\n${c.name}  ${stars}${s > 1 ? `\n${s} days in a row` : ''}${where ? `\n${where}` : ''}`;
}

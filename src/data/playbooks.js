import { PLAYBOOK } from '../tuning.js';
import { stream } from '../core/rng.js';
import { TEAMS } from './teams.js';
import { RUN_PLAYS, PASS_PLAYS } from '../game/plays.js';

/**
 * A PLAYBOOK PER TEAM, built once and cached.
 *
 * Every team used to call from the same eleven plays, so the only thing separating a ground team
 * from a passing team was how often the CPU picked a run — the plays themselves were identical.
 * Now each of the forty carries its own book, drawn from the shared pool and weighted by its
 * `bias`, and no two are the same set.
 *
 * THREE RULES, and the first is the one that matters:
 *
 *   1. EVERY BOOK CAN DO EVERYTHING. A team is never left unable to run inside, throw deep or beat
 *      a blitz. Bias changes how MUCH of each thing a team carries, never whether it has any — a
 *      playbook with a hole in it is not a style, it is a broken team.
 *   2. It is deterministic. Seeded per team, so a given franchise's book is the same in every
 *      session and a player can learn it.
 *   3. The staples are in every book. A handful of plays are the game's vocabulary; leaving them
 *      out of some teams would mean the play you just learned vanishing when you switch sides.
 */

/** In every book, always. The plays a player has a right to expect wherever they are. */
const STAPLE_RUNS = ['dive', 'sweep'];
const STAPLE_PASSES = ['slants', 'curls', 'verts'];

/**
 * What each style reaches for. The numbers are WEIGHTS on a tag, not quotas — a RUN team is more
 * likely to carry a second power concept, not guaranteed to.
 */
const BIAS_TASTE = {
  RUN: { inside: 3.0, power: 2.6, option: 2.0, outside: 1.6, screen: 1.3, playaction: 1.6, deep: 0.7, short: 1.1 },
  AIR: { deep: 2.8, shot: 2.4, timing: 2.0, crossing: 1.8, medium: 1.7, short: 1.3, inside: 0.6, option: 0.4 },
  BAL: { medium: 1.6, timing: 1.5, zone: 1.4, inside: 1.3, outside: 1.3, short: 1.3, deep: 1.3 },
  BLITZ: { antiblitz: 2.4, quick: 2.2, screen: 2.0, misdirection: 1.8, gadget: 1.6, outside: 1.4, deep: 1.0 },
};

/**
 * Pick `count` plays from `pool`, favouring the ones this style likes.
 *
 * Weighted sampling WITHOUT replacement, so a book never carries the same concept twice. `must`
 * goes in first and is not subject to the weighting at all.
 */
function draft(pool, count, taste, rnd, must = []) {
  const chosen = pool.filter((p) => must.includes(p.id));
  const rest = pool.filter((p) => !must.includes(p.id));

  const weightOf = (p) => {
    let w = 1;
    for (const t of p.tags || []) w *= taste[t] ?? 1;
    return w;
  };

  // ROULETTE, not take-the-top-N. Scoring every play and keeping the highest is deterministic
  // given a bias, so two teams that share one produced the SAME BOOK — 31 distinct out of 32, and
  // "each team has a unique playbook" is not a claim that survives an exception. Drawing one at a
  // time in proportion to weight means a heavily-favoured play is usually in and never certain.
  const bag = rest.map((p) => ({ p, w: weightOf(p) }));
  while (chosen.length < count && bag.length) {
    const total = bag.reduce((s, e) => s + e.w, 0);
    let r = rnd.next() * total;
    let i = 0;
    while (i < bag.length - 1 && (r -= bag[i].w) > 0) i++;
    chosen.push(bag[i].p);
    bag.splice(i, 1);
  }
  // Present them in pool order, so a book reads as a playbook rather than as a draw order.
  return pool.filter((p) => chosen.includes(p));
}

const cache = new Map();

/** One team's book: `{ run: [...], pass: [...] }`. Cached — a book never changes during a session. */
export function playbookFor(teamIndex) {
  if (cache.has(teamIndex)) return cache.get(teamIndex);
  const team = TEAMS[teamIndex] || TEAMS[0];
  const taste = BIAS_TASTE[team.bias] || BIAS_TASTE.BAL;
  const rnd = stream(`playbook-${team.abbr}-${teamIndex}`);

  const book = {
    teamIndex,
    bias: team.bias,
    run: draft(RUN_PLAYS, PLAYBOOK.RUNS_PER_TEAM, taste, rnd, STAPLE_RUNS),
    pass: draft(PASS_PLAYS, PLAYBOOK.PASSES_PER_TEAM, taste, rnd, STAPLE_PASSES),
  };
  cache.set(teamIndex, book);
  return book;
}

/** Every play a team carries, both categories. Used by the tests and the roster screens. */
export const allPlaysFor = (teamIndex) => {
  const b = playbookFor(teamIndex);
  return [...b.run, ...b.pass];
};

/**
 * How different two books are, 0..1. Only the suite uses it — but "each team should have a unique
 * playbook" is a claim that has to be measurable or it is just a hope.
 */
export function bookDistance(a, b) {
  const A = new Set(allPlaysFor(a).map((p) => p.id));
  const B = new Set(allPlaysFor(b).map((p) => p.id));
  let shared = 0;
  for (const id of A) if (B.has(id)) shared++;
  return 1 - shared / Math.max(A.size, B.size);
}

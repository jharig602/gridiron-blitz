import { CLUB, RATINGS } from '../tuning.js';
import { stream } from '../core/rng.js';
import { KEY_RATINGS, overallOf } from '../data/ratings.js';
import { rebuildRoster } from '../data/roster.js';
import { fame, yearOf } from './book.js';
import { PHASE, winPct } from './league.js';

/**
 * RUNNING THE CLUB, week to week: three things to try to do in the next game, the practice points they pay, and
 * what the points buy, which is making a man better. And one thing the owner wants by the end of the year.
 *
 * It all lives in `league.club[team]`, so it is saved with the career and a career from before there was any of
 * this simply starts having it. A goal is stored as { id, n, who }, and is only ever judged against FACTS: what
 * one side has done in a game so far (see `factsOf`). The same judge runs after every play and at the whistle.
 */

const sum = (men, ...keys) => men.reduce((s, m) => s + keys.reduce((a, k) => a + (m[k] || 0), 0), 0);

/** `box` is [ours, theirs] as commentary/postgame.js makes them; the rest is what a box score does not have. */
export function factsOf({ box, us, them, gave = 0, longest = 0, hits = 0, first = false }) {
  const [a, b] = box;
  return {
    us, them, gave, longest, hits, first, men: a,
    py: sum(a, 'py'), ry: sum(a, 'ry'), td: sum(a, 'rt', 'pt'), sk: sum(a, 'sk'), ic: sum(a, 'ic'), ff: sum(a, 'ff'),
    ay: sum(b, 'ry'), ap: sum(b, 'py'),
  };
}

/**
 * Every goal there is. `n` is what to ask for in a game of two-minute quarters: a longer game asks for more. `under`
 * is a promise that is only kept at the final whistle. `man` is one player's. Set so that the computer, which is
 * nobody's idea of a genius, does each of them somewhere around a third to two thirds of the time.
 */
export const GOALS = [
  { id: 'pts', kind: 'attack', n: [20, 30], of: (f) => f.us, say: (n) => `SCORE ${n} POINTS` },
  { id: 'py', kind: 'attack', n: [130, 200], step: 10, of: (f) => f.py, say: (n) => `THROW FOR ${n} YARDS` },
  { id: 'ry', kind: 'attack', n: [80, 120], step: 10, of: (f) => f.ry, say: (n) => `RUN FOR ${n} YARDS` },
  { id: 'long', kind: 'attack', n: [25, 35], step: 5, flat: true, of: (f) => f.longest, say: (n) => `SCORE FROM ${n} YARDS OUT` },
  { id: 'gave', kind: 'attack', n: [1, 2], under: true, of: (f) => f.gave, say: (n) => `NO MORE THAN ${n === 1 ? 'ONE TURNOVER' : `${n} TURNOVERS`}` },
  { id: 'first', kind: 'attack', n: [1, 1], flat: true, of: (f) => (f.first ? 1 : 0), say: () => 'SCORE FIRST' },
  { id: 'hold', kind: 'stop', n: [17, 24], under: true, of: (f) => f.them, say: (n) => `HOLD THEM TO ${n} POINTS` },
  { id: 'sk', kind: 'stop', n: [1, 1], flat: true, of: (f) => f.sk, pts: 2, say: () => 'SACK THE QUARTERBACK' },
  { id: 'ic', kind: 'stop', n: [1, 2], of: (f) => f.ic, say: (n) => (n === 1 ? 'INTERCEPT A PASS' : `INTERCEPT ${n} PASSES`) },
  { id: 'ay', kind: 'stop', n: [70, 100], step: 10, under: true, of: (f) => f.ay, say: (n) => `KEEP THEM UNDER ${n} YARDS ON THE GROUND` },
  { id: 'hits', kind: 'stop', n: [5, 7], of: (f) => f.hits, say: (n) => `LAND ${n} BIG HITS` },
  { id: 'win', kind: 'stop', n: [4, 10], flat: true, end: true, of: (f) => f.us - f.them, say: (n) => `WIN BY ${n} OR MORE` },
  { id: 'qbtd', kind: 'man', role: 'QB', n: [2, 3], of: (f, m) => m.pt, say: (n, w) => `${w}: ${n} TOUCHDOWN PASSES` },
  { id: 'rbry', kind: 'man', role: 'RB', n: [50, 90], step: 10, of: (f, m) => m.ry, say: (n, w) => `${w}: ${n} RUSHING YARDS` },
  { id: 'rbtd', kind: 'man', role: 'RB', n: [2, 2], of: (f, m) => m.rt + m.ct, say: (n, w) => `${w}: ${n} TOUCHDOWNS` },
  { id: 'wrcy', kind: 'man', role: 'WR', n: [40, 80], step: 10, of: (f, m) => m.cy, say: (n, w) => `${w}: ${n} RECEIVING YARDS` },
  { id: 'wrtd', kind: 'man', role: 'WR', n: [1, 1], flat: true, of: (f, m) => m.ct + m.rt, say: (n, w) => `${w}: A TOUCHDOWN CATCH` },
  { id: 'lbtk', kind: 'man', role: 'LB', n: [3, 4], of: (f, m) => m.tk, say: (n, w) => `${w}: ${n} TACKLES` },
  { id: 'cbtk', kind: 'man', role: 'CB', n: [2, 4], of: (f, m) => m.tk, say: (n, w) => `${w}: ${n} TACKLES` },
];
const goalOf = (id) => GOALS.find((g) => g.id === id);

/** What it asks for in a game this long. `pace` is 1 at two-minute quarters. */
function target(goal, pace) {
  const g = goalOf(goal.id);
  if (g.flat || pace === 1) return goal.n;
  const step = g.step || 1;
  return Math.max(1, Math.round((goal.n * pace) / step) * step);
}
export const paceOf = (quarterSeconds) => Math.max(0.6, Math.min(2, (quarterSeconds / 120) ** 0.8));
export const worth = (goal) => { const g = goalOf(goal.id); return g.pts || (g.kind === 'man' ? CLUB.MAN : CLUB.GOAL); };
export const sayGoal = (goal, pace = 1) => goalOf(goal.id).say(target(goal, pace), goal.who?.last.toUpperCase());

/** How it is going: { now, n, done, blown }. `over` is the final whistle, when a promise is finally kept. */
export function judge(goal, facts, pace = 1, over = false) {
  const g = goalOf(goal.id);
  const n = target(goal, pace);
  const man = goal.who && facts?.men.find((m) => m.last === goal.who.last && m.first === goal.who.first);
  const now = facts ? Math.round((goal.who ? (man ? g.of(facts, man) : 0) : g.of(facts)) || 0) : 0;
  if (g.under) return { now, n, done: over && now <= n, blown: now > n, under: true };
  return { now, n, done: now >= n && (over || !g.end), blown: false };
}

// ---------------------------------------------------------------------------------------------
// The week
// ---------------------------------------------------------------------------------------------

const BLANK = () => ({ pts: CLUB.START, week: '', goals: [], trained: {}, year: 0, owner: null, last: null });
const weekKey = (league) => `${league.year}-${league.phase === PHASE.PLAYOFFS ? `p${league.playoffs?.round ?? 0}` : league.week}`;

/** One franchise's side of all this, with this week's goals set. */
export function clubOf(league, team) {
  league.club ??= {};
  const c = (league.club[team] ??= BLANK());
  if (c.year !== league.year) {
    c.year = league.year;
    c.trained = {};
    c.owner = league.phase === PHASE.OFFSEASON ? null : { id: wants(league, team), met: null };
  }
  const key = weekKey(league);
  if (c.week !== key && league.phase !== PHASE.OFFSEASON) {
    c.week = key;
    c.goals = setGoals(league, team, key);
    c.last = null;
  }
  return c;
}

function setGoals(league, team, key) {
  const rnd = stream(`goals-${key}-${team}-${league.seed}`);
  const before = league.club[team].goals.map((g) => g.id);
  const one = (list) => list[Math.floor(rnd.next() * list.length)];
  const make = (kind) => {
    const g = one(GOALS.filter((x) => x.kind === kind && !before.includes(x.id)));
    const step = g.step || 1;
    const n = Math.round((g.n[0] + rnd.next() * (g.n[1] - g.n[0])) / step) * step;
    if (kind !== 'man') return { id: g.id, n };
    const who = one(league.rosters[team].players.filter((p) => p.role === g.role && p.string === 1 && !p.hurt));
    return who ? { id: g.id, n, who: { first: who.name.first, last: who.name.last } } : null;
  };
  return [make('attack'), make('stop'), make('man') || make('attack')];
}

/** The final whistle of a game somebody played. Pays, and says what for: { rows, won, earned }. */
export function fileGoals(league, team, facts, pace) {
  const c = clubOf(league, team);
  const rows = c.goals.map((g) => ({ text: sayGoal(g, pace), pts: worth(g), done: judge(g, facts, pace, true).done }));
  const won = facts.us > facts.them;
  const earned = rows.reduce((s, r) => s + (r.done ? r.pts : 0), 0) + (won ? CLUB.WIN : 0);
  c.pts += earned;
  c.last = { rows, won, earned };
  return c.last;
}

/** A game nobody played still pays for a win. */
export function fileSimmed(league, team, g) {
  const won = g.home === team ? g.hs > g.as : g.as > g.hs;
  clubOf(league, team).pts += won ? CLUB.WIN : 0;
}

// ---------------------------------------------------------------------------------------------
// Practice
// ---------------------------------------------------------------------------------------------

export const trainCost = (p) => 1 + Math.max(0, Math.floor((p.overall - 60) / 10));
/** How often a man can be worked on in one year. The quick learners take more of it. */
export const trainMost = (p) => (p.age >= CLUB.OLD ? 1 : CLUB.TIMES[p.dev] ?? CLUB.TIMES.steady);
export const trainLeft = (league, team, p) => Math.max(0, trainMost(p) - (clubOf(league, team).trained[p.id] || 0));

/** Work with one man until he is a point better at his job. { ok, why } or { ok, up: { rating: by }, overall }. */
export function train(league, team, id) {
  const c = clubOf(league, team);
  const p = league.rosters[team].players.find((x) => x.id === id);
  if (!p) return { ok: false, why: 'No such player.' };
  if (!trainLeft(league, team, p)) return { ok: false, why: `${p.name.last} has had all the practice he can take this year` };
  const cost = trainCost(p);
  if (c.pts < cost) return { ok: false, why: `That costs ${cost}. You have ${c.pts}. Win games and hit your goals` };
  const max = RATINGS.MAX ?? 99;
  const keys = KEY_RATINGS[p.role];
  const was = p.overall;
  const before = { ...p.ratings };
  for (let i = 0; i < 4 && overallOf(p) <= was; i++) for (const k of keys) p.ratings[k] = Math.min(max, p.ratings[k] + 1);
  p.overall = overallOf(p);
  if (p.overall <= was) { p.ratings = before; p.overall = was; return { ok: false, why: `${p.name.last} cannot get any better than this` }; }
  c.pts -= cost;
  c.trained[p.id] = (c.trained[p.id] || 0) + 1;
  rebuildRoster(league.rosters[team]);
  return { ok: true, overall: p.overall, up: Object.fromEntries(keys.map((k) => [k, p.ratings[k] - before[k]]).filter((x) => x[1] > 0)) };
}

// ---------------------------------------------------------------------------------------------
// The owner
// ---------------------------------------------------------------------------------------------

const played = (league, team) => (league.playoffs?.past || []).flat().filter((g) => g.home === team || g.away === team);
const beat = (g, team) => (g.home === team ? g.hs > g.as : g.as > g.hs);
/** Easiest first. What he asks for depends on how good the team is supposed to be. */
export const OWNER = [
  { id: 'seven', say: 'WIN 7 GAMES', pts: 6, met: (l, t) => l.records[t].w >= 7 },
  { id: 'playoffs', say: 'MAKE THE PLAYOFFS', pts: 8, met: (l, t) => !!l.playoffs?.seeds.some((s) => s.includes(t)) },
  { id: 'round', say: 'WIN A PLAYOFF GAME', pts: 10, met: (l, t) => played(l, t).some((g) => beat(g, t)) },
  { id: 'bowl', say: 'GET TO THE BLITZ BOWL', pts: 14, met: (l, t) => [l.playoffs?.champion, l.playoffs?.runnerUp].includes(t) },
];
export const ownerWants = (c) => OWNER.find((o) => o.id === c?.owner?.id) || null;
function wants(league, team) {
  const mine = league.rosters[team].overall;
  const rank = league.rosters.filter((r) => r.overall > mine).length;
  return rank < 4 ? 'bowl' : rank < 12 ? 'round' : rank < 25 ? 'playoffs' : 'seven';
}
/** The season is over. Did he get what he wanted? */
export function payOwner(league, team) {
  const c = clubOf(league, team);
  const o = ownerWants(c);
  if (!o || c.owner.met !== null) return;
  c.owner.met = o.met(league, team);
  if (c.owner.met) c.pts += o.pts;
}

/** The best season anybody had, and a good team helps. */
export function mostValuable(league) {
  let best = null;
  for (const r of league.rosters) {
    const team = 0.75 + 0.5 * winPct(league.records[r.teamIndex]);
    for (const p of r.players) {
      if (p.role === 'C' || p.role === 'G' || !p.log?.length) continue;
      const v = fame(p.role, yearOf(p, league.year)) * team;
      if (!best || v > best.v) best = { v, p, t: r.teamIndex };
    }
  }
  return best && best.v > 0 ? { name: `${best.p.name.first} ${best.p.name.last}`, role: best.p.role, team: best.t, id: best.p.id } : null;
}

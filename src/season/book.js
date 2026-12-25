import { BOOK, SEASON } from '../tuning.js';
import { stream } from '../core/rng.js';
import { TEAMS } from '../data/teams.js';
import { LEGENDS, clubYears } from '../data/legends.js';
import { touchdowns } from './around.js';

/**
 * THE BOOK: what every man has done, and who did it better.
 *
 * A player carries his own seasons, `p.log`, one row a year (two if he was traded), and that is the
 * ONLY place a number is kept. This season, his career, the league leaders and the record lists are all
 * added up from the rows, so no two screens can disagree. `p.pro` is the year he turned professional.
 *
 * Regular season only, as in any record book. A game somebody played files its real box score; a
 * simulated one gets a made-up box that adds up to the score it finished with.
 */

const QB = ['att', 'cmp', 'py', 'pt', 'int', 'car', 'ry', 'rt'];
const SKILL = ['car', 'ry', 'rt', 'rec', 'cy', 'ct'];
const DEF = ['tk', 'sk', 'ic', 'ff', 'dt'];
/** What is written down for each position. Linemen have games played, and that is all they ever get. */
export const FIELDS = { QB, RB: SKILL, WR: SKILL, DL: DEF, LB: DEF, CB: DEF, S: DEF, C: [], G: [] };

/** Every list in the book. `say` and `one` are how the booth says it and `near` is about one very good game's worth. */
export const CATS = [
  { id: 'td', label: 'TOUCHDOWNS', say: 'touchdowns', one: 'touchdown', near: 4, of: (r) => (r.rt || 0) + (r.ct || 0) + (r.dt || 0), roles: ['RB', 'WR'] },
  { id: 'pt', label: 'PASSING TOUCHDOWNS', say: 'touchdown passes', one: 'touchdown pass', near: 5, roles: ['QB'] },
  { id: 'py', label: 'PASSING YARDS', say: 'passing yards', one: 'passing yard', near: 320, roles: ['QB'] },
  { id: 'ry', label: 'RUSHING YARDS', say: 'rushing yards', one: 'rushing yard', near: 160, roles: ['RB'] },
  { id: 'rt', label: 'RUSHING TOUCHDOWNS', say: 'rushing touchdowns', one: 'rushing touchdown', near: 3, roles: ['RB'] },
  { id: 'rec', label: 'CATCHES', say: 'catches', one: 'catch', near: 7, roles: ['RB', 'WR'] },
  { id: 'cy', label: 'RECEIVING YARDS', say: 'receiving yards', one: 'receiving yard', near: 170, roles: ['WR', 'RB'] },
  { id: 'ct', label: 'RECEIVING TOUCHDOWNS', say: 'touchdown catches', one: 'touchdown catch', near: 3, roles: ['WR', 'RB'] },
  { id: 'ic', label: 'INTERCEPTIONS', say: 'interceptions', one: 'interception', near: 2, roles: ['CB', 'S', 'LB', 'DL'] },
  { id: 'sk', label: 'SACKS', say: 'sacks', one: 'sack', near: 2, roles: ['DL', 'LB'] },
  { id: 'tk', label: 'TACKLES', say: 'tackles', one: 'tackle', near: 8, roles: ['LB', 'S', 'CB', 'DL'] },
];
export const catOf = (id) => CATS.find((c) => c.id === id);
export const amount = (cat, r) => (cat.of ? cat.of(r) : r[cat.id] || 0);
export const comma = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');

let version = 0;
const touched = () => { version++; };

// ---------------------------------------------------------------------------------------------
// One man's numbers
// ---------------------------------------------------------------------------------------------

function rowFor(p, y, t) {
  p.log ??= [];
  let r = p.log[p.log.length - 1];
  if (!r || r.y !== y || r.t !== t) {
    r = { y, t, g: 0 };
    for (const f of FIELDS[p.role] || []) r[f] = 0;
    p.log.push(r);
  }
  return r;
}

function credit(p, y, t, line) {
  const r = rowFor(p, y, t);
  r.g++;
  for (const f of FIELDS[p.role] || []) r[f] += Math.round(line[f] || 0);
}

const sumOf = (rows) => {
  const out = { g: 0 };
  for (const r of rows) for (const k in r) if (k !== 'y' && k !== 't') out[k] = (out[k] || 0) + r[k];
  return out;
};
export const careerOf = (p) => sumOf(p.log || []);
/** One entry a year, whoever he played it for. */
export function seasonsOf(p) {
  const by = new Map();
  for (const r of p.log || []) by.set(r.y, [...(by.get(r.y) || []), r]);
  return [...by].map(([y, rows]) => ({ ...sumOf(rows), y, t: rows[rows.length - 1].t }));
}
export const yearOf = (p, y) => sumOf((p.log || []).filter((r) => r.y === y));
/** 1 is a rookie. */
export const seasonNumber = (p, year) => Math.max(1, year - (p.pro ?? year) + 1);
export const nth = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'TH' : ['TH', 'ST', 'ND', 'RD'][n % 10] || 'TH'}`;
const nameOf = (p) => `${p.name.first} ${p.name.last}`;

/** His numbers in a few words, the ones his position is known for. */
export function lineOf(role, s) {
  const c = comma;
  if (role === 'QB') return `${c(s.py || 0)} YDS, ${s.pt || 0} TD, ${s.int || 0} INT`;
  if (role === 'RB') return `${c(s.ry || 0)} RUSH YDS, ${(s.rt || 0) + (s.ct || 0)} TD`;
  if (role === 'WR') return `${s.rec || 0} CATCHES, ${c(s.cy || 0)} YDS, ${(s.rt || 0) + (s.ct || 0)} TD`;
  if (role === 'C' || role === 'G') return `${s.g || 0} GAMES`;
  // Nobody needs telling that a cornerback has no sacks.
  return [`${s.tk || 0} TACKLES`, s.sk ? `${s.sk} SACK${s.sk > 1 ? 'S' : ''}` : '', s.ic ? `${s.ic} INT` : ''].filter(Boolean).join(', ');
}

// ---------------------------------------------------------------------------------------------
// A game
// ---------------------------------------------------------------------------------------------

const wobble = (rnd, by) => 1 + (rnd.next() + rnd.next() - 1) * by;
/** How many times a thing that happens `mean` times a game happened. */
function count(rnd, mean) {
  let n = 0;
  let k = Math.exp(-Math.max(0, mean));
  let p = k;
  const u = rnd.next();
  while (u > p && n < 9) { n++; k *= mean / n; p += k; }
  return n;
}
const skill = (p, by) => Math.max(0.25, 1 + (p.overall - BOOK.PAR) * by);

/** Pick one of [man, weight]. */
function draw(rnd, pool) {
  let r = rnd.next() * pool.reduce((s, x) => s + x[1], 0);
  for (const x of pool) { r -= x[1]; if (r <= 0) return x[0]; }
  return pool[0]?.[0];
}

/** A box score for one side of a simulated game, made to agree with who scored its touchdowns. */
function simBox(roster, foe, tds, rnd) {
  const box = new Map();
  const on = (p) => { if (!box.has(p)) box.set(p, {}); return box.get(p); };
  const add = (p, k, n) => { if (p) on(p)[k] = (on(p)[k] || 0) + n; };
  const men = (role, string) => roster.players.filter((p) => p.role === role && p.string === string && !p.hurt);
  const [B, off, def] = [BOOK, roster.overall, foe.overall];
  for (const role of ['QB', 'RB', 'WR', 'C', 'G']) men(role, 1).forEach(on);
  for (const role of ['DL', 'LB', 'CB', 'S']) [...men(role, 1), ...men(role, 2)].forEach(on);

  const qb = men('QB', 1)[0] || roster.offenseDepth[3][0];
  const backs = [...men('RB', 1).map((p) => [p, B.RUSH[0]]), ...men('RB', 2).map((p) => [p, B.RUSH[1]])];
  const hands = [...men('RB', 1).map((p) => [p, B.CATCH.RB[0]]), ...men('RB', 2).map((p) => [p, B.CATCH.RB[1]]),
    ...men('WR', 1).map((p) => [p, B.CATCH.WR[0]]), ...men('WR', 2).map((p) => [p, B.CATCH.WR[1]])].map(([p, w]) => [p, w * skill(p, 0.03)]);
  const air = tds.filter((t) => t.air);
  const ground = tds.filter((t) => !t.air);
  const tough = 1 - (def - B.PAR_TEAM) * 0.006;

  const py = (B.PASS[0] + B.PASS[1] * air.length) * skill(qb, 0.014) * tough * wobble(rnd, 0.4);
  const cmp = Math.max(air.length, Math.round(py / (B.PER_CATCH * wobble(rnd, 0.2))));
  const caught = new Map();
  air.forEach((t) => caught.set(t.p, (caught.get(t.p) || 0) + 1));
  for (let i = air.length; i < cmp; i++) { const p = draw(rnd, hands); if (p) caught.set(p, (caught.get(p) || 0) + 1); }
  const worth = [...caught].map(([p, n]) => [p, n, n * (p.role === 'RB' ? 13 : 27) * wobble(rnd, 0.5)]);
  const all = worth.reduce((s, w) => s + w[2], 0) || 1;
  let yards = 0;
  for (const [p, n, w] of worth) { const y = Math.round(py * w / all); add(p, 'rec', n); add(p, 'cy', y); yards += y; }
  air.forEach((t) => add(t.p, 'ct', 1));
  const ints = count(rnd, B.INTS * Math.max(0.35, 1 - (qb.overall - B.PAR) * 0.022));
  add(qb, 'cmp', cmp); add(qb, 'py', yards); add(qb, 'pt', air.length); add(qb, 'int', ints);
  add(qb, 'att', Math.max(cmp + ints, Math.round(cmp / (B.CMP * skill(qb, 0.006) * wobble(rnd, 0.15)))));

  const rush = (B.RUN[0] + B.RUN[1] * ground.length) * tough * (1 + (off - B.PAR_TEAM) * 0.004);
  for (const [p, share] of backs) {
    const y = Math.round(rush * share * skill(p, 0.02) * wobble(rnd, 0.6));
    add(p, 'ry', y); add(p, 'car', Math.max(1, Math.round(y / (B.PER_CARRY * wobble(rnd, 0.3)))));
  }
  add(qb, 'ry', Math.round(5 * wobble(rnd, 1.6))); add(qb, 'car', 1);
  ground.forEach((t) => { add(t.p, 'rt', 1); add(t.p, 'car', t.p === qb ? 0 : 1); if (t.p !== qb && !backs.some((b) => b[0] === t.p)) add(t.p, 'ry', t.yards || 4); });

  return { box, ints };
}

/** What the other side's defense did about it. */
function simDefense(roster, ints, rnd, box) {
  const add = (p, k, n) => { if (p && n) { if (!box.has(p)) box.set(p, {}); box.get(p)[k] = (box.get(p)[k] || 0) + n; } };
  const men = roster.players.filter((p) => BOOK.TACKLES[p.role] && p.string <= 2 && !p.hurt);
  const pool = (w, by) => men.map((p) => [p, w[p.role] * (p.string === 1 ? 1 : 0.2) * skill(p, by) ** 2]);
  for (const p of men) add(p, 'tk', count(rnd, BOOK.TACKLES[p.role] * (p.string === 1 ? 1 : 0.22) * skill(p, 0.02)));
  const pick = (w, by, k, n) => { const from = pool(w, by); for (let i = 0; i < n; i++) { const p = draw(rnd, from); add(p, k, 1); if (k === 'ic' && rnd.next() < BOOK.PICK_SIX) add(p, 'dt', 1); } };
  pick(BOOK.SACK_BY, 0.05, 'sk', count(rnd, BOOK.SACKS));
  pick(BOOK.PICK_BY, 0.03, 'ic', ints);
  pick(BOOK.TACKLES, 0.02, 'ff', count(rnd, 0.5));
}

/** File a simulated regular-season game. The scorers are the ones the halftime show talked about. */
export function simStats(league, g) {
  const rnd = stream(`box-${league.year}-${league.week}-${g.home}-${g.away}-${league.seed}`);
  const td = touchdowns(league, g, g.hs, g.as);
  const [h, a] = [league.rosters[g.home], league.rosters[g.away]];
  const one = simBox(h, a, td.filter((t) => t.side === 0), rnd);
  const two = simBox(a, h, td.filter((t) => t.side === 1), rnd);
  simDefense(h, two.ints, rnd, one.box);
  simDefense(a, one.ints, rnd, two.box);
  fileBox(league, g.home, one.box, g.away);
  fileBox(league, g.away, two.box, g.home);
}

/** File a game somebody played. `sides` is [home, away], each a list of { first, last, num, ...line }. */
export function realStats(league, g, sides) {
  [g.home, g.away].forEach((t, i) => {
    const men = league.rosters[t].players;
    const box = new Map();
    for (const x of sides[i] || []) {
      const p = men.find((m) => m.name.last === x.last && m.name.first === x.first && m.num === x.num) || men.find((m) => m.name.last === x.last);
      if (p) box.set(p, x);
    }
    for (const p of men) if (p.string === 1 && !p.hurt && !box.has(p)) box.set(p, {});
    fileBox(league, t, box, i ? g.home : g.away);
  });
}

/** How good a day that was, in touchdowns or so. For the papers. */
const day = (role, l) => (role === 'QB' ? (l.pt || 0) * 0.8 + (l.py || 0) / 130 - (l.int || 0) * 0.5
  : (l.rt || 0) + (l.ct || 0) + (l.dt || 0) * 1.5 + ((l.ry || 0) + (l.cy || 0)) / 75 + (l.sk || 0) * 0.7 + (l.ic || 0) + (l.tk || 0) * 0.08);

function fileBox(league, team, box, foe) {
  // The man of the match on each side, kept until the next one.
  let top = null;
  for (const [p, l] of box) { const v = day(p.role, l); if (v > (top?.v || 0)) top = { v, n: nameOf(p), r: p.role, line: lineOf(p.role, l) }; }
  league.stars ??= {};
  league.stars[team] = top && { ...top, v: Math.round(top.v * 10) / 10 };
  for (const [p, line] of box) {
    credit(p, league.year, team, line);
    for (const c of CATS) {
      const v = Math.round(amount(c, line));
      if (v > 0) gameMark(league, c, { n: nameOf(p), id: p.id, r: p.role, t: team, y: league.year, v, o: foe });
    }
  }
  touched();
}

/** A single game good enough for the list goes in it. The list starts with the old-timers' in it. */
function gameMark(league, c, mark) {
  const floor = OLD_GAMES[c.id][BOOK.GAMES - 1]?.v ?? 0;
  if (mark.v <= floor) return;
  league.games ??= {};
  const list = league.games[c.id] = [...(league.games[c.id] || []), mark].sort((a, b) => b.v - a.v || a.y - b.y);
  list.length = Math.min(list.length, BOOK.GAMES);
}

// ---------------------------------------------------------------------------------------------
// The years before anybody was watching
// ---------------------------------------------------------------------------------------------

/** An ordinary game for a starter this good. The averages the simulated games come out at. */
function typical(role, ovr) {
  const q = (by) => Math.max(0.25, 1 + (ovr - BOOK.PAR) * by);
  const b = BOOK.TYPICAL[role];
  if (!b) return {};
  const lift = BOOK.LIFT[role];
  const out = {};
  for (const k of Object.keys(b)) out[k] = b[k] * (k === 'int' ? Math.max(0.35, 1 - (ovr - BOOK.PAR) * 0.022) : k === 'tk' ? q(0.02) : q(lift));
  return out;
}

/** How far below his best a man is at this age. */
const shape = (age) => -Math.max(0, SEASON.PEAK_AGE - age) * BOOK.GREW - Math.max(0, age - SEASON.DECLINE_AGE) * BOOK.FADED;

/**
 * Give a man the seasons he must already have had. A thirty-three year old did not appear from nowhere,
 * and a book with nobody in it but the dead is not much of a book. Made once and then kept.
 */
function past(league, p, team) {
  const rnd = stream(`past-${p.id}-${league.seed}`);
  const y = league.year;
  const from = p.drafted?.year ?? Math.min(y, y - p.age + 21 + Math.floor(rnd.next() * 3));
  p.pro = from;
  p.log = [];
  if (from >= y && !league.week) return;
  // Most men have been in one place. Some have been about a bit.
  const here = team ?? Math.floor(rnd.next() * 32);
  const elsewhere = () => { for (let i = 0; i < 20; i++) { const t = Math.floor(rnd.next() * 32); if (t !== here && clubYears(TEAMS[t].abbr)[0] <= from) return t; } return 0; };
  const born = Math.max(clubYears(TEAMS[here].abbr)[0], here >= 32 && league.joined ? league.joined : 0);
  const years = y - from;
  let moved = from + (years >= 4 && rnd.next() < 0.32 ? 2 + Math.floor(rnd.next() * (years - 2)) : 0);
  if (team == null) moved = y + 1;
  if (p.drafted) moved = from;
  moved = Math.max(moved, born);
  const old = moved > from ? elsewhere() : here;
  const played = league.phase === 'regular' ? league.week : SEASON.WEEKS;
  for (let year = from; year <= y; year++) {
    const games = year === y ? played : SEASON.WEEKS;
    if (!games || (year === y && team == null)) continue;
    const was = p.overall + shape(p.age - (y - year)) - shape(p.age);
    const starts = year === y ? p.string === 1 : was + (rnd.next() - 0.5) * 8 >= BOOK.STARTS && (year > from || rnd.next() < 0.5);
    const g = Math.max(1, Math.round(games * (rnd.next() < 0.7 ? 1 : 0.45 + rnd.next() * 0.5)));
    const r = rowFor(p, year, year < moved ? old : here);
    r.g += g;
    const mean = typical(p.role, Math.min(BOOK.PRIME, was));
    const form = wobble(rnd, 0.2);
    for (const f of FIELDS[p.role]) {
      const m = (mean[f] || 0) * g * (starts ? form : 0.14);
      r[f] += ['pt', 'int', 'rt', 'ct', 'sk', 'ic', 'ff', 'dt'].includes(f) ? Math.round(Math.max(0, m + (rnd.next() + rnd.next() - 1) * Math.sqrt(m) * 1.6)) : Math.round(m * wobble(rnd, 0.1));
    }
    if (p.role === 'QB') { r.cmp = Math.min(r.cmp, r.att); }
  }
}

/** Everybody has a past and a first year. Safe to call at any time: it only fills in what is missing. */
export function readyBook(league) {
  if (league.teamsNow && !league.joined) league.joined = league.year + 1;
  league.rosters.forEach((r, t) => { for (const p of r.players) if (!p.log) past(league, p, t); });
  for (const p of league.freeAgents) if (!p.log) past(league, p, null);
  touched();
}

/** The year this club took the field in THIS league. */
export const foundedIn = (league, t) => (t >= 32 && league?.joined) || TEAMS[t].est;

// ---------------------------------------------------------------------------------------------
// The lists
// ---------------------------------------------------------------------------------------------

export const SCOPES = [
  { id: 'year', label: 'THIS SEASON' }, { id: 'career', label: 'CAREER' }, { id: 'season', label: 'BEST SEASONS' }, { id: 'game', label: 'BEST GAMES' },
];

const OLD_GAMES = Object.fromEntries(CATS.map((c) => [c.id, LEGENDS.filter((l) => l.game?.[c.id])
  .map((l) => ({ n: l.n, r: l.r, at: l.game.at, y: l.game.y, v: l.game[c.id], man: l })).sort((a, b) => b.v - a.v)]));

const at = (t) => (typeof t === 'string' ? t : TEAMS[t].abbr);
/** Every club he wore the shirt of, in order, the last few if there were many. */
export function clubsOf(m) {
  const list = m.at ? m.at.slice() : [...new Set((m.log || []).filter((r) => r.g).map((r) => at(r.t)))];
  return list.length > 3 ? [list[0], '…', ...list.slice(-2)] : list;
}

/** Everyone who counts: men still playing, men who have finished, and the ones from before. */
function everybody(league) {
  const out = [];
  league.rosters.forEach((r, t) => r.players.forEach((p) => out.push({ p, name: nameOf(p), r: p.role, t, active: true })));
  league.freeAgents.forEach((p) => out.push({ p, name: nameOf(p), r: p.role, t: null, active: true }));
  (league.past || []).forEach((p) => out.push({ p, name: p.n, r: p.r, t: null, active: false }));
  return out;
}

let cached = { key: '', lists: null };
/** Every list at once, worked out again only when a number has changed. */
export function lists(league) {
  const key = `${version}-${league.seed}-${league.year}-${league.week}-${league.phase}-${league.slot}-${(league.past || []).length}`;
  if (cached.key === key && cached.league === league) return cached.lists;
  const out = {};
  const people = everybody(league).map((m) => ({ ...m, seasons: seasonsOf(m.p) })).map((m) => ({ ...m, total: sumOf(m.seasons.map(({ y, t, ...s }) => s)) }));
  for (const c of CATS) {
    const top = { year: [], career: [], season: [], game: [] };
    for (const m of people) {
      const clubs = () => clubsOf(m.p).join(', ');
      const v = amount(c, m.total);
      if (v > 0) top.career.push({ n: m.name, r: m.r, v, active: m.active, clubs, when: () => `${m.p.pro}–${m.active ? '' : m.p.to}`, man: m.p, id: m.p.id });
      for (const s of m.seasons) {
        const x = amount(c, s);
        if (!x) continue;
        const e = { n: m.name, r: m.r, v: x, y: s.y, active: m.active, clubs: () => at(s.t), when: () => String(s.y), man: m.p, id: m.p.id };
        top.season.push(e);
        if (s.y === league.year) top.year.push(e);
      }
    }
    for (const l of LEGENDS) {
      if (amount(c, l.all)) top.career.push({ n: l.n, r: l.r, v: amount(c, l.all), clubs: () => clubsOf(l).join(', '), when: () => `${l.from}–${l.to}`, man: l });
      for (const s of l.best) if (amount(c, s)) top.season.push({ n: l.n, r: l.r, v: amount(c, s), y: s.y, clubs: () => s.at, when: () => String(s.y), man: l });
    }
    const alive = new Map(people.map((m) => [m.p.id, m]));
    top.game = [...OLD_GAMES[c.id], ...(league.games?.[c.id] || [])].map((g) => ({
      ...g, active: !!alive.get(g.id)?.active, man: g.man || alive.get(g.id)?.p || null, clubs: () => g.at || at(g.t), when: () => (g.o != null ? `${g.y} v ${at(g.o)}` : String(g.y)),
    }));
    out[c.id] = Object.fromEntries(Object.entries(top).map(([k, rows]) => [k, rows.sort((a, b) => b.v - a.v || (a.y || 0) - (b.y || 0)).slice(0, BOOK.TOP)
      .map((e) => ({ ...e, clubs: e.clubs(), when: e.when() }))]));
    out[c.id].game.length = Math.min(out[c.id].game.length, BOOK.GAMES);
  }
  cached = { key, lists: out, league };
  return out;
}

/** Where he stands on the all-time lists: [{ cat, rank, v }], best first. */
export const placesOf = (league, p) => CATS.flatMap((c) => {
  const i = lists(league)[c.id].career.findIndex((e) => e.man === p);
  return i < 0 ? [] : [{ cat: c, rank: i + 1, v: lists(league)[c.id].career[i].v }];
}).sort((a, b) => a.rank - b.rank);

// ---------------------------------------------------------------------------------------------
// Calling it a career
// ---------------------------------------------------------------------------------------------

/** How big a career that was. 1 gets you in the Hall of Fame. */
export function fame(role, s, best = 0) {
  if (role === 'C' || role === 'G') return best >= BOOK.HALL_LINE[1] ? s.g / BOOK.HALL_LINE[0] : 0;
  const H = BOOK.HALL;
  const of = (k, v) => v / H[k];
  if (role === 'QB') return (of('pt', s.pt || 0) + of('py', s.py || 0)) / 2;
  if (role === 'RB' || role === 'WR') return Math.max((of('ry', s.ry || 0) + of('td', (s.rt || 0) + (s.ct || 0))) / 2, (of('cy', s.cy || 0) + of('td', (s.rt || 0) + (s.ct || 0))) / 2);
  return Math.max(of('sk', s.sk || 0), of('ic', s.ic || 0), of('tk', s.tk || 0));
}
export const greatness = (p) => fame(p.role ?? p.r, careerOf(p), p.peak || p.overall || 0);

/** He is done. What is left is his name, his numbers and where he did it. */
export function farewell(league, p, team) {
  const all = careerOf(p);
  const man = {
    id: p.id, n: nameOf(p), r: p.role, num: p.num, pro: p.pro ?? league.year, to: p.log?.filter((r) => r.g).pop()?.y ?? league.year,
    age: p.age, t: team, log: p.log || [], last: p.overall, peak: Math.max(p.peak || 0, p.overall),
  };
  if (fame(p.role, all, man.peak) >= 1) man.hall = league.year;
  return man;
}

/** Keep the ones worth remembering: anybody in the Hall, and anybody still on a list. */
export function remember(league, men) {
  league.past = [...(league.past || []), ...men];
  touched();
  const on = new Set(Object.values(lists(league)).flatMap((c) => [...c.career, ...c.season].map((e) => e.man)));
  league.past = league.past.filter((m) => m.hall || on.has(m));
  touched();
}

/** Everybody in the Hall of Fame, newest first and then the old-timers. */
export const hallOfFame = (league) => [
  ...(league.past || []).filter((m) => m.hall).sort((a, b) => b.hall - a.hall || greatness(b) - greatness(a)),
  ...LEGENDS.slice().sort((a, b) => b.to - a.to),
];

/** Once a year: how good he ever got, which a lineman's case rests on, and who is telling people this is it. */
export function openingDay(league) {
  const rnd = stream(`last-${league.year}-${league.seed}`);
  for (const r of league.rosters) {
    for (const p of r.players) {
      if (p.age >= SEASON.DECLINE_AGE - 3) p.peak = Math.max(p.peak || 0, p.overall);
      if (p.age >= BOOK.LAST_LAP_AGE && !p.last && greatness(p) >= BOOK.LAST_LAP && rnd.next() < BOOK.LAST_LAP_ODDS) p.last = league.year;
    }
  }
}

// ---------------------------------------------------------------------------------------------
// What is in reach
// ---------------------------------------------------------------------------------------------

/**
 * The marks one team's men could pass in their next game. Plain records, for the hub and the booth:
 * `kind` is career, season, or 'round' for a round number (`round`) in his own career.
 * { id, first, last, role, cat, say, kind, rank, have, goal, who, since, need }.
 */
export function inReach(league, team, stretch = 1) {
  if (league.phase !== 'regular') return [];
  const out = [];
  const all = lists(league);
  for (const p of league.rosters[team].players) {
    if (p.string > 2 || p.hurt || !p.log?.length) continue;
    const total = careerOf(p);
    const now = yearOf(p, league.year);
    for (const c of CATS) {
      if (!c.roles.includes(p.role)) continue;
      const put = (kind, have, list, places) => {
        const others = list.filter((e) => e.man !== p);
        const above = others.filter((e) => e.v >= have);
        const next = above[above.length - 1];
        if (!next || above.length > places || !have) return;
        const need = next.v - have + 1;
        if (need <= c.near * stretch) out.push({ id: p.id, first: p.name.first, last: p.name.last, role: p.role, cat: c.id, say: c.say, one: c.one, kind, rank: above.length, have, goal: next.v, who: next.n, tale: next.man?.say || null, since: next.y ?? null, need });
      };
      const round = BOOK.ROUND[c.id];
      if (round) {
        const have = amount(c, total);
        const at = (Math.floor(have / round) + 1) * round;
        if (at - have <= c.near * stretch) out.push({ id: p.id, first: p.name.first, last: p.name.last, role: p.role, cat: c.id, say: c.say, one: c.one, kind: 'round', rank: 50, have, goal: at - 1, round: at, who: null, tale: null, since: null, need: at - have });
      }
      put('career', amount(c, total), all[c.id].career, BOOK.TOP);
      put('season', amount(c, now), all[c.id].season, 1);
    }
  }
  return out.sort((a, b) => a.rank - b.rank || a.need / catOf(a.cat).near - b.need / catOf(b.cat).near);
}

/**
 * The old hands on a team that anybody at home would know: how many years, what he has done, and whether
 * this is his last. For the booth.
 */
export const oldHands = (league, team) => league.rosters[team].players
  .filter((p) => p.string === 1 && !p.hurt && (p.last || (seasonNumber(p, league.year) >= BOOK.OLD_HAND && greatness(p) >= BOOK.KNOWN)))
  .map((p) => ({ first: p.name.first, last: p.name.last, seasons: seasonNumber(p, league.year), age: p.age, leaving: !!p.last, line: spoken(p) }))
  .filter((p) => p.line);
function spoken(p) {
  const s = careerOf(p);
  const [n, what] = { QB: [s.pt, 'touchdown passes'], RB: [(s.rt || 0) + (s.ct || 0), 'touchdowns'], WR: [(s.rt || 0) + (s.ct || 0), 'touchdowns'], DL: [s.sk, 'sacks'], LB: [s.tk, 'tackles'], CB: [s.ic, 'interceptions'], S: [s.ic, 'interceptions'] }[p.role] || [];
  return n > 1 ? `${n} career ${what}` : '';
}

/** The best anybody has ever done in one game, for every list. */
export const gameRecords = (league) => CATS.map((c) => {
  const e = lists(league)[c.id].game[0];
  return e ? { cat: c.id, say: c.say, one: c.one, kind: 'game', rank: 1, have: 0, goal: e.v, who: e.n, tale: e.man?.say || null, since: e.y } : null;
}).filter(Boolean);

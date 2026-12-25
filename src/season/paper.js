import { stream } from '../core/rng.js';
import { TEAMS, divisionName, sameDivision } from '../data/teams.js';
import { comma, inReach } from './book.js';
import { hurtOn } from './injuries.js';
import { divisionTable, streakOf } from './league.js';
import { roundName } from './playoffs.js';
import { CORNER, HEADS, MASTS, NOTES } from '../data/headlines.js';

/**
 * THE MORNING PAPER. What happened last week, as the paper in your own town saw it: a headline about your game,
 * three stories from around the league and something from the back pages. It is worked out from the results and
 * nothing is kept, so it reads the same every time it is opened. The words are data/headlines.js's.
 */

const nick = (i) => TEAMS[i].name;
const surname = (full) => full.split(' ').slice(-1)[0];
const fill = (s, f) => s.replace(/\{(\w+)\}/g, (m, k) => f[k] ?? m);

/** "0 TACKLES, 1 INT" the way a newspaper would put it: nobody prints what a man did not do. */
const spell = (line) => line.split(', ').filter((s) => !s.startsWith('0 ')).join(', ').toLowerCase()
  .replace(/\b1 (tackle|sack|catch(?=es))(s|es)\b/g, '1 $1')
  .replace(/\b(td|int|yds)\b/g, (m) => ({ td: 'TD', int: 'INT', yds: 'yards' })[m]);

/** The games the paper is about: last week, or the last round that finished. */
function edition(league) {
  const past = league.playoffs?.past;
  if (past?.length) return { games: past[past.length - 1], when: roundName(past.length - 1), id: `p${past.length}` };
  if (!league.week) return null;
  return { games: league.schedule[league.week - 1], when: `WEEK ${league.week}`, id: `w${league.week}` };
}

export function frontPage(league, team) {
  const ed = edition(league);
  if (!ed) return null;
  const rnd = stream(`paper-${league.year}-${ed.id}-${team}-${league.seed}`);
  const one = (list) => list[Math.floor(rnd.next() * list.length)];
  const facts = (g) => {
    const w = g.hs >= g.as ? g.home : g.away;
    const l = w === g.home ? g.away : g.home;
    const hi = Math.max(g.hs, g.as);
    const lo = Math.min(g.hs, g.as);
    return { g, w, l, by: hi - lo, sum: hi + lo, W: nick(w), L: nick(l), hi, lo, score: `${hi}-${lo}`, city: TEAMS[w].city, lcity: TEAMS[l].city };
  };

  // --- the big one: your own game, or that you did not have one ---------------------------------------------
  const mine = ed.games.find((g) => g.home === team || g.away === team);
  const f = mine && facts(mine);
  const star = f && league.stars?.[team];
  const run = streakOf(league, team);
  const final = ed.when === 'BLITZ BOWL';
  let kind = 'idle';
  if (f) {
    const won = f.w === team && f.by > 0;
    kind = f.by === 0 ? 'tie' : final ? (won ? 'champions' : 'runnersUp') : league.playoffs?.past && !won ? 'knockedOut' : league.playoffs?.past ? 'advance'
      : won ? (run >= 4 && rnd.next() < 0.6 ? 'streak' : f.by >= 21 ? 'rout' : f.by <= 3 ? 'squeaker' : 'win')
        : run <= -4 && rnd.next() < 0.6 ? 'slump' : f.by >= 21 ? 'routed' : f.by <= 3 ? 'heartbreak' : 'loss';
  }
  const us = { ...(f || {}), T: nick(team), O: f ? nick(f.w === team ? f.l : f.w) : '', n: Math.abs(run), C: TEAMS[team].city };
  const [head, deck] = one(HEADS[kind]);
  // A playoff round leaves no box score, so there is nobody to name.
  const hero = star && !league.playoffs?.past && star.v >= 1.5 ? fill(one(f.w === team ? NOTES.hero : NOTES.lonely), { who: star.n, last: surname(star.n), line: spell(star.line) }) : '';

  // --- the rest of the league: whatever was least likely -----------------------------------------------------
  const out = [];
  const add = (weight, id, x) => out.push({ weight: weight + rnd.next() * 0.6, id, text: fill(one(NOTES[id]), x), teams: [x.w, x.l].filter((t) => t != null) });
  const rate = (t) => league.rosters[t].overall;
  for (const g of ed.games) {
    if (g === mine) continue;
    const x = facts(g);
    if (final) { add(9, 'bowl', x); continue; }
    if (x.by === 0) { add(3, 'tie', x); continue; }
    const gap = rate(x.l) - rate(x.w);
    if (gap >= 5) add(2 + gap / 5, 'upset', x);
    else if (x.by >= 28) add(1.5 + x.by / 28, 'rout', x);
    else if (x.sum >= 75) add(1 + x.sum / 75, 'shootout', x);
    else if (x.by <= 2) add(1.6, 'close', x);
    if (sameDivision(x.w, team) || sameDivision(x.l, team)) add(1.8, 'division', { ...x, D: divisionName(TEAMS[team]) });
  }
  if (!league.playoffs?.past) {
    TEAMS.forEach((_, t) => {
      const s = streakOf(league, t);
      if (t === team || !league.records[t] || Math.abs(s) < 5) return;
      add(Math.abs(s) / 2.6, s > 0 ? 'hot' : 'cold', { T: nick(t), n: Math.abs(s), w: t });
    });
    const best = Object.entries(league.stars || {}).filter(([t, x]) => x && Number(t) !== team).sort((a, b) => b[1].v - a[1].v)[0];
    if (best) add(2.6, 'monster', { who: best[1].n, last: surname(best[1].n), T: nick(best[0]), line: spell(best[1].line), w: Number(best[0]) });
    const table = divisionTable(league, team);
    if (league.week > 3 && table[0].idx === team) add(1.9, 'onTop', { T: nick(team), D: divisionName(TEAMS[team]), O: nick(table[1].idx) });
    const near = one(inReach(league, team, 1.3).slice(0, 4));
    if (near) add(2.4, 'chase', { who: `${near.first} ${near.last}`, need: comma(near.need), say: near.need === 1 ? near.one : near.say, mark: near.kind === 'round' ? `${comma(near.round)} for his career` : near.kind === 'season' ? 'the season record' : near.rank === 1 ? 'the all-time record' : `passing ${near.who} on the all-time list` });
    const out3 = hurtOn(league.rosters[team]).filter((p) => p.string === 1 || p.overall >= 72)[0];
    if (out3) add(2.2, 'hurt', { who: `${out3.name.first} ${out3.name.last}`, last: out3.name.last, what: out3.hurt.what.toLowerCase(), n: `${out3.hurt.games} ${out3.hurt.games === 1 ? 'game' : 'games'}` });
  }
  const stories = [];
  for (const s of out.sort((a, b) => b.weight - a.weight)) {
    // One story a game, and not three of the same kind.
    if (stories.length === 4 || stories.some((o) => o.id === s.id || o.teams.some((t) => s.teams.includes(t)))) continue;
    stories.push(s);
  }
  while (stories.length < 4) stories.push({ id: 'corner', text: one(CORNER.filter((c) => !stories.some((s) => s.text === c))), teams: [] });
  return {
    mast: fill(one([MASTS[(team + league.seed) % MASTS.length]]), { C: TEAMS[team].city.toUpperCase() }), when: `${ed.when}, ${league.year}`, kind, good: ['win', 'rout', 'squeaker', 'streak', 'advance', 'champions'].includes(kind),
    head: fill(head, us).toUpperCase(), deck: fill(deck, us), hero, sides: f ? [{ t: f.g.away, pts: f.g.as }, { t: f.g.home, pts: f.g.hs }] : [],
    table: league.playoffs?.past ? null : { name: divisionName(TEAMS[team]), rows: divisionTable(league, team).map((r) => ({ t: r.idx, rec: `${r.w}-${r.l}${r.t ? `-${r.t}` : ''}` })) },
    foe: f ? (f.w === team ? f.l : f.w) : null, stories: stories.map((s) => s.text), corner: one(CORNER.filter((c) => !stories.some((s) => s.text === c))),
  };
}

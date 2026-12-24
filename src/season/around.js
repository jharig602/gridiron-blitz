import { stream } from '../core/rng.js';
import { TEAMS } from '../data/teams.js';
import { simResult } from './simgame.js';
import { weekGames, isUserTeam, standings, streakOf } from './league.js';
import { roundName } from './playoffs.js';

/**
 * AROUND THE LEAGUE — the other games, while yours is still going on.
 *
 * Everybody else's week is decided by simgame.js when the week turns over. This decides it a little
 * earlier, writes the answer on the fixture so it cannot come out differently later, and works
 * backwards from each final score to who scored it and when. At halftime of your game some of
 * those games are over, some are in the fourth quarter and some have only just kicked off.
 *
 * It returns facts. What is worth saying about them is commentary/halftime.js's business.
 */

/** Decide everybody else's results now. `simOtherGames` and `simRound` use these when they exist. */
export function decideOthers(league) {
  const rnd = stream(`week-${league.year}-${league.phase}-${league.phase === 'playoffs' ? league.playoffs.round : league.week}-${league.seed}`);
  for (const g of slate(league)) {
    if (g.played || g.fh != null) continue;
    if (isUserTeam(league, g.home) || isUserTeam(league, g.away)) continue;
    const r = simResult(league.rosters[g.home], league.rosters[g.away], rnd);
    g.fh = r.hs;
    g.fa = r.as;
  }
}

const slate = (league) => (league.phase === 'playoffs' ? league.playoffs?.games || [] : weekGames(league));

/** Break a final score into touchdowns and field goals. */
function plays(points) {
  for (let td = Math.floor(points / 7); td >= 0; td--) {
    const left = points - td * 7;
    if (left % 3 === 0) return [...Array(td).fill(7), ...Array(left / 3).fill(3)];
  }
  // 1, 2, 4, 5, 8, 11: something odd happened. Call the leftovers safeties and leave it there.
  const rest = points % 7;
  return [...Array(Math.floor(points / 7)).fill(7), ...(rest ? [rest] : [])];
}

/** Who gets into the end zone for this team, weighted by how good he is. */
function scorer(roster, rnd) {
  const pool = roster.players
    .filter((p) => ['RB', 'WR', 'TE', 'QB'].includes(p.role))
    .map((p) => ({ p, w: ((p.overall || 60) - 45) ** 2 * (p.role === 'QB' ? 0.35 : 1) }));
  let r = rnd.next() * pool.reduce((s, x) => s + x.w, 0);
  for (const x of pool) { r -= x.w; if (r <= 0) return x.p; }
  return pool[0]?.p;
}

export function aroundTheLeague(league, homeTeam, awayTeam) {
  decideOthers(league);
  const table = [0, 1].map((c) => standings(league, c));
  const place = (i) => table[TEAMS[i].conf].findIndex((r) => r.idx === i) + 1;
  const out = [];
  for (const g of slate(league)) {
    if (g.home === homeTeam && g.away === awayTeam) continue;
    const fh = g.played ? g.hs : g.fh;
    const fa = g.played ? g.as : g.fa;
    if (fh == null) continue;                       // the other person's game, not played yet
    const rnd = stream(`tape-${league.year}-${league.week}-${g.home}-${g.away}-${league.seed}`);
    // How far through it is, 0..1.05. Kickoffs are staggered, so the ticker has all kinds on it.
    const at = g.played ? 2 : [0.3, 0.52, 0.74, 0.93, 0.98, 2][Math.floor(rnd.next() * 6)] + rnd.next() * 0.04;
    const log = [];
    for (const [side, pts] of [[0, fh], [1, fa]]) {
      for (const n of plays(pts)) {
        const who = n === 7 ? scorer(league.rosters[side ? g.away : g.home], rnd) : null;
        log.push({ side, n, t: rnd.next(), who: who?.name ? `${who.name.first} ${who.name.last}` : null, last: who?.name?.last || null, pos: who?.role || null, yards: n === 7 ? 2 + Math.floor(rnd.next() ** 2 * 78) : 0 });
      }
    }
    log.sort((a, b) => a.t - b.t);
    const seen = log.filter((s) => s.t <= at);
    const sc = [0, 0];
    let deficit = [0, 0];
    for (const s of seen) {
      sc[s.side] += s.n;
      deficit = [Math.max(deficit[0], sc[1] - sc[0]), Math.max(deficit[1], sc[0] - sc[1])];
    }
    const tds = new Map();
    for (const s of seen) if (s.who) tds.set(s.who, { name: s.who, last: s.last, pos: s.pos, side: s.side, n: (tds.get(s.who)?.n || 0) + 1, long: Math.max(s.yards, tds.get(s.who)?.long || 0) });
    const star = [...tds.values()].sort((a, b) => b.n - a.n || b.long - a.long)[0] || null;
    const q = Math.min(4, Math.floor(at * 4) + 1);
    const left = Math.max(1, Math.round((1 - ((at * 4) % 1)) * 120));
    // What there is to show: every touchdown so far, and who threw it if somebody did.
    const throwerOf = (s) => league.rosters[s ? g.away : g.home].players.filter((p) => p.role === 'QB' && !p.hurt).sort((a, b) => b.overall - a.overall)[0];
    const tds7 = seen.filter((s) => s.who).map((s) => {
      const air = s.pos === 'WR' || s.pos === 'TE';
      const qb = air ? throwerOf(s.side) : null;
      return { side: s.side, name: s.who, last: s.last, pos: s.pos, yards: s.yards, quarter: Math.min(4, Math.floor(s.t * 4) + 1), passer: qb?.name?.last || null };
    });
    const side = (i) => {
      const rec = league.records[i] || { w: 0, l: 0, t: 0 };
      return { idx: i, abbr: TEAMS[i].abbr, city: TEAMS[i].city, name: TEAMS[i].name, w: rec.w, l: rec.l, place: place(i), conf: TEAMS[i].conf, streak: streakOf(league, i), human: isUserTeam(league, i) };
    };
    out.push({
      home: side(g.home), away: side(g.away), hs: sc[0], as: sc[1], final: at > 1,
      quarter: at > 1 ? 4 : q, clock: at > 1 ? 0 : left,
      label: at > 1 ? 'FINAL' : `${['1ST', '2ND', '3RD', '4TH'][q - 1]} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`,
      star, tds: tds7, comeback: deficit, round: league.phase === 'playoffs' ? roundName(league.playoffs.round) : null,
    });
  }
  return out;
}

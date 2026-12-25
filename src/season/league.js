import { SEASON } from '../tuning.js';
import { stream } from '../core/rng.js';
import { TEAMS, CONFERENCES, DIVISIONS, sameDivision } from '../data/teams.js';
import { generateRoster, rebuildRoster, makePlayer } from '../data/roster.js';
import { OFFENSE_SET, DEFENSE_SET } from '../game/formations.js';
import { rollDev } from './draft.js';

/**
 * The league: a season's worth of state, owned here and nowhere else.
 *
 * THE LEAGUE OWNS ITS OWN ROSTERS. `data/roster.js` generates a pristine league and caches it for
 * exhibition play; a career copies that once at creation and then mutates its copy freely — ages,
 * contracts, trades, the draft. The game reads them through the provider seam in roster.js, so
 * nothing downstream knows the difference. See the header there.
 *
 * Everything in here must survive `JSON.stringify` and come back identical, because that is the
 * save file. No class instances, no functions on the data, no references shared between two
 * objects that both get serialised — a player is stored ONCE, on his team, and referred to by id
 * everywhere else.
 */

export const PHASE = {
  REGULAR: 'regular',
  PLAYOFFS: 'playoffs',
  OFFSEASON: 'offseason',
};

/** Weeks given over to division games: the three rivals once each, and later all three again. */
export const RIVALRY_WEEKS = [2, 5, 8, 10, 13, 15];

function shuffled(rnd, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd.next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * A 16-week schedule where every team plays exactly once a week.
 *
 * SIX DIVISION GAMES: each of the three rivals, home and away, the last of them on the last weekend.
 * THE OTHER TEN pair whole divisions off against each other. Ten divisions in a circle give nine
 * rounds in which every division meets a different one, and the tenth week reuses a pairing with the
 * teams moved round by one. So nobody outside your division is ever met twice, and nobody has a bye.
 */
export function buildSchedule(rnd) {
  const divs = shuffled(rnd, CONFERENCES.flatMap((_, conf) => DIVISIONS.map((div) =>
    shuffled(rnd, TEAMS.flatMap((t, i) => (t.conf === conf && t.div === div ? [i] : []))))));
  const weeks = Array.from({ length: SEASON.WEEKS }, () => []);

  // The three ways to pair four people off, and then the same again the other way round.
  const pairs = [[[0, 1], [2, 3]], [[2, 0], [3, 1]], [[0, 3], [1, 2]]];
  RIVALRY_WEEKS.forEach((w, n) => {
    for (const d of divs) {
      for (const [x, y] of pairs[n % 3]) weeks[w].push(n < 3 ? makeGame(d[x], d[y], w) : makeGame(d[y], d[x], w));
    }
  });

  let rot = divs.slice(1);
  const rounds = [];
  for (let r = 0; r < divs.length - 1; r++) {
    const round = [[divs[0], rot[0]]];
    for (let i = 1; i < divs.length / 2; i++) round.push([rot[i], rot[rot.length - i]]);
    rounds.push({ round, turn: Math.floor(rnd.next() * 4) });
    rot = [rot[rot.length - 1], ...rot.slice(0, -1)];
  }
  const cross = weeks.map((_, w) => w).filter((w) => !RIVALRY_WEEKS.includes(w));
  const slate = shuffled(rnd, rounds);
  while (slate.length < cross.length) {
    const again = slate[slate.length - divs.length + 1];
    slate.push({ round: again.round, turn: (again.turn + 1) % 4 });
  }
  // Whoever has had fewer home games so far is at home.
  const homes = new Array(TEAMS.length).fill(0);
  cross.forEach((w, n) => {
    for (const [p, q] of slate[n].round) {
      p.forEach((a, i) => {
        const b = q[(i + slate[n].turn) % 4];
        const swap = homes[a] === homes[b] ? rnd.next() < 0.5 : homes[a] > homes[b];
        homes[swap ? b : a]++;
        weeks[w].push(swap ? makeGame(b, a, w) : makeGame(a, b, w));
      });
    }
  });
  return weeks;
}

const makeGame = (home, away, week) => ({ home, away, week, hs: 0, as: 0, played: false });

/**
 * Guarantee the two rival franchises actually meet.
 *
 * Two teams in the same division meet twice anyway. Any other pair meets once at most and usually not
 * at all, and for a rival career that is a coin flip on whether the two people ever play each other,
 * which is the entire point of the mode. So the fixture is forced, twice, once at each home.
 *
 * The swap preserves the perfect matching: in a chosen week A plays X and B plays Y, and those two
 * games become A–B and X–Y. Every team still plays exactly once that week. X–Y may end up
 * duplicating a fixture elsewhere in the season; weeks are chosen to avoid it where possible, and
 * one repeated CPU-vs-CPU game out of 320 is a far smaller cost than a rivalry that never happens.
 */
export function forceDerby(schedule, a, b) {
  const pairKey = (h, w) => [h, w].sort((x, y) => x - y).join('-');
  const existing = new Set();
  for (const week of schedule) for (const g of week) existing.add(pairKey(g.home, g.away));

  // They may already be drawn together — the round robin does not guarantee it, but it does not
  // forbid it either. Count what is there before adding any, or a natural meeting plus two forced
  // ones gives the rivals three games against each other and one fewer against everybody else.
  const natural = [];
  schedule.forEach((week, w) => {
    const g = week.find((x) => (x.home === a && x.away === b) || (x.home === b && x.away === a));
    if (g) natural.push({ w, g });
  });
  let need = Math.max(0, 2 - natural.length);
  if (!need) return natural.map((n) => n.w);

  // If they meet once already, the forced one hosts at the other end so they get a home game each.
  let nextHost = natural.length === 1 ? (natural[0].g.home === a ? b : a) : a;
  const made = natural.map((n) => n.w);

  for (let w = 0; w < schedule.length && need > 0; w++) {
    // Never at the cost of somebody's division game.
    if (made.includes(w) || RIVALRY_WEEKS.includes(w)) continue;
    const week = schedule[w];
    const gA = week.find((g) => g.home === a || g.away === a);
    const gB = week.find((g) => g.home === b || g.away === b);
    if (!gA || !gB || gA === gB) continue;
    const x = gA.home === a ? gA.away : gA.home;
    const y = gB.home === b ? gB.away : gB.home;
    // Prefer a swap that does not duplicate an existing fixture; accept one only if the last
    // required derby would otherwise be impossible.
    if ((existing.has(pairKey(x, y)) || sameDivision(x, y)) && need > 1) continue;

    gA.home = nextHost;
    gA.away = nextHost === a ? b : a;
    gB.home = x;
    gB.away = y;
    existing.add(pairKey(x, y));
    made.push(w);
    nextHost = nextHost === a ? b : a;
    need--;
  }
  return made;
}

/**
 * A fresh career.
 *
 * `userTeams` is the franchises real people own — one in a solo or co-op career, TWO when two
 * people are each running their own team in the same league. `userTeam` stays as an alias for the
 * first of them, because most of the game only ever needs "the player's team" and threading an
 * index through all of it would buy nothing.
 *
 * `careerMode` is how the games get played, not who owns what: 'coop' is a one-franchise career
 * where both people drive that team's players, which is why it has one entry in `userTeams`.
 */
export function createLeague(userTeams, seed = Date.now(), careerMode = 'solo') {
  const rnd = stream(`league-${seed}`);
  const teams = Array.isArray(userTeams) ? userTeams.slice() : [userTeams];
  const rosters = TEAMS.map((t, i) => seasonRoster(i));
  const schedule = buildSchedule(rnd);
  // A rival career must have a derby, and the round robin does not guarantee one.
  if (careerMode === 'rival' && teams.length > 1) forceDerby(schedule, teams[0], teams[1]);

  return {
    version: SEASON.SAVE_VERSION,
    seed,
    year: SEASON.START_YEAR,
    week: 0,
    phase: PHASE.REGULAR,
    careerMode,
    userTeams: teams,
    userTeam: teams[0],
    rosters,
    schedule,
    records: TEAMS.map((t, i) => newRecord(i)),
    playoffs: null,
    draft: null,
    freeAgents: seedFreeAgents(),
    /** One entry per completed season: who won, who lost, what the users did. */
    history: [],
  };
}

/** Is this team owned by a person? Anything not in the list is run by the computer. */
export const isUserTeam = (league, idx) => (league.userTeams || [league.userTeam]).includes(idx);

/** The franchises a person owns, always as an array — solo careers included. */
export const userTeamsOf = (league) => league.userTeams || [league.userTeam];

const newRecord = (idx) => ({ idx, w: 0, l: 0, t: 0, pf: 0, pa: 0 });

/**
 * A generated roster, prepared for career play: every player gets an id, an age he already had,
 * and a contract. Contracts are what make an offseason a decision rather than a menu.
 */
function seasonRoster(teamIndex) {
  const r = generateRoster(teamIndex);
  const rnd = stream(`contracts-${teamIndex}`);
  const grow = stream(`dev-${teamIndex}`);
  for (const p of r.players) {
    p.id = `${TEAMS[teamIndex].abbr}-${p.unit}${p.slot}-${p.num}-${p.name.last}`;
    p.years = 1 + Math.floor(rnd.next() * SEASON.MAX_CONTRACT);
    p.salary = salaryFor(p);
    if (p.age <= 24) p.dev = rollDev(grow);
  }
  return r;
}

/**
 * What a player is worth, in cap units.
 *
 * Superlinear in overall so a star costs far more than two ordinary players, but not so steep
 * that the cap becomes unusable — the exponent was 1.75 and put 18 of 32 teams over the cap
 * before a single game was played, which made every contract and every trade impossible.
 */
export function salaryFor(p) {
  const base = Math.max(1, p.overall - 45);
  const v = Math.round(Math.pow(base, 1.6) / 9) + 1;
  // Young players are cheap, players past their peak are discounted, primes cost full freight.
  const ageMult = p.age <= 24 ? 0.72 : p.age >= 33 ? 0.68 : 1;
  return Math.max(1, Math.round(v * ageMult));
}

export const capUsed = (roster) => roster.players.reduce((s, p) => s + (p.salary || 0), 0);
export const capRoom = (roster) => SEASON.CAP - capUsed(roster);

/** The games a given week holds. */
export const weekGames = (league, week = league.week) => league.schedule[week] || [];

/**
 * A given franchise's fixture in a week, or null.
 *
 * Takes the TEAM rather than reading `league.userTeam`, because in a rival career there are two
 * of them and "the user's game" is not a single thing any more.
 */
export function gameForTeam(league, team, week = league.week) {
  return weekGames(league, week).find((g) => g.home === team || g.away === team) || null;
}

/** The primary franchise's fixture. Kept for the solo and co-op paths, which only have one. */
export function userGame(league, week = league.week) {
  return gameForTeam(league, league.userTeam, week);
}

/** Every fixture this week involving a human-owned franchise. One entry when both meet. */
export function userGames(league, week = league.week) {
  const out = [];
  for (const t of userTeamsOf(league)) {
    const g = gameForTeam(league, t, week);
    if (g && !out.includes(g)) out.push(g);
  }
  return out;
}

/** Record a finished game onto both teams' records. Idempotent per game object. */
export function applyResult(league, game, homeScore, awayScore) {
  if (game.played) return;
  game.hs = homeScore;
  game.as = awayScore;
  game.played = true;

  const h = league.records[game.home];
  const a = league.records[game.away];
  h.pf += homeScore; h.pa += awayScore;
  a.pf += awayScore; a.pa += homeScore;
  if (homeScore > awayScore) { h.w++; a.l++; }
  else if (awayScore > homeScore) { a.w++; h.l++; }
  else { h.t++; a.t++; }

  recordStreak(league, game.home, homeScore, awayScore);
  recordStreak(league, game.away, awayScore, homeScore);
  recordMeeting(league, game, homeScore, awayScore);
}

/**
 * Current run of wins or losses, as a signed number: +3 is three straight wins, -2 is two straight
 * defeats. Kept as a running total rather than recomputed, because the schedule is wiped every
 * year and a streak has to survive that — "five in a row" does not stop being true in January.
 */
function recordStreak(league, team, forPts, againstPts) {
  league.streaks = league.streaks || {};
  const s = league.streaks[team] || 0;
  if (forPts > againstPts) league.streaks[team] = s > 0 ? s + 1 : 1;
  else if (forPts < againstPts) league.streaks[team] = s < 0 ? s - 1 : -1;
  else league.streaks[team] = 0;
}

/**
 * The running head-to-head between two teams, across every season this league has played.
 *
 * This is the only place a rivalry can come from. The schedule is rebuilt each year, so without a
 * record that outlives it the booth could never say "they have not beaten them since 2027" — the
 * evidence would have been thrown away the moment the season rolled over.
 */
function recordMeeting(league, game, hs, as) {
  league.h2h = league.h2h || {};
  const key = h2hKey(game.home, game.away);
  const rec = league.h2h[key] || { games: 0, wins: {}, lastYear: null, lastWinner: null, lastScore: null };
  rec.games++;
  const winner = hs > as ? game.home : as > hs ? game.away : null;
  if (winner != null) rec.wins[winner] = (rec.wins[winner] || 0) + 1;
  rec.lastYear = league.year;
  rec.lastWinner = winner;
  rec.lastScore = [hs, as];
  league.h2h[key] = rec;
}

export const h2hKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
export const meetingsBetween = (league, a, b) => league.h2h?.[h2hKey(a, b)] || null;
export const streakOf = (league, team) => league.streaks?.[team] || 0;

export const winPct = (r) => (r.w + r.l + r.t ? (r.w + r.t * 0.5) / (r.w + r.l + r.t) : 0);

/**
 * Standings for one conference, or the whole league when `conf` is null.
 *
 * Ties break on point differential then points for — enough to make seeding deterministic, which
 * matters because the playoff bracket is built from this and a wobbling sort would reseed a
 * bracket between two renders of the same screen.
 */
export function standings(league, conf = null) {
  return league.records
    .filter((r) => r.idx < teamsIn(league) && (conf === null || TEAMS[r.idx].conf === conf))
    .slice()
    .sort((x, y) =>
      winPct(y) - winPct(x)
      || (y.pf - y.pa) - (x.pf - x.pa)
      || y.pf - x.pf
      || x.idx - y.idx);
}

/**
 * How many teams are playing this season. All of them, except in a career that was already under way
 * when the league grew from 32: that season finishes as it started and the new eight join in the next.
 * They hold a roster and draft picks from the day the save is opened. See `expand`.
 */
export const teamsIn = (league) => league.teamsNow ?? TEAMS.length;

/** One division, best first. `of` is any team in it. */
export function divisionTable(league, of) {
  return standings(league, TEAMS[of].conf).filter((r) => sameDivision(r.idx, of));
}

/**
 * A conference in PLAYOFF order: the five division winners, then everybody else. The first eight are
 * in, so winning your division is always a home game and never depends on anybody else.
 */
export function seeding(league, conf) {
  const table = standings(league, conf);
  if (league.teamsNow) return table;                 // no changing the rules halfway through a season
  const top = table.filter((r) => divisionTable(league, r.idx)[0] === r);
  return [...top, ...table.filter((r) => !top.includes(r))];
}

/**
 * Bring a career from the 32-team league up to date. The new teams are signed up at once, so there is
 * somebody to draft and trade for, but this season's schedule, table and playoffs stay as they were.
 */
export function expand(league) {
  const had = league.rosters.length;
  if (had >= TEAMS.length) return league;
  for (let i = had; i < TEAMS.length; i++) {
    league.rosters.push(seasonRoster(i));
    league.records.push(newRecord(i));
  }
  league.teamsNow = had;
  league.joined = league.year + 1;
  return league;
}

/** True once every game on the regular-season slate has a result. */
export const regularSeasonOver = (league) => league.week >= SEASON.WEEKS;

/** Rebuild every roster's derived views — after a trade, the draft, or loading a save. */
export function rebuildAll(league) {
  for (const r of league.rosters) rebuildRoster(r);
}

/**
 * A handful of unsigned veterans, so free agency is never an empty screen.
 *
 * Without this the market is bare for the first several seasons — every CPU team can afford its
 * whole roster at the starting cap, so nobody gets cut and there is nothing to sign. A real league
 * always has useful players looking for work, and a feature whose screen says "nobody available"
 * for three years reads as broken rather than as quiet.
 */
export function seedFreeAgents(year = null, want = SEASON.OPENING_FREE_AGENTS) {
  const rnd = stream(year == null ? 'free-agents-opening' : `free-agents-${year}`);
  const roles = [...OFFENSE_SET.map((s) => s.role), ...DEFENSE_SET.map((s) => s.role)];
  const pool = [];
  for (let i = 0; i < want; i++) {
    const role = roles[Math.floor(rnd.next() * roles.length)];
    const p = makePlayer(rnd, role, 0, { centre: 58 + Math.floor(rnd.next() * 14), keyBonus: 5 });
    p.age = 27 + Math.floor(rnd.next() * 7);
    p.id = `fa-${year ?? 'open'}-${i}`;
    p.years = 0;
    p.salary = salaryFor(p);
    p.unit = 'offense';
    pool.push(p);
  }
  return pool;
}

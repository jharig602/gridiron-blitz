import { SEASON } from '../tuning.js';
import { stream } from '../core/rng.js';
import { TEAMS, divisionName, sameDivision } from '../data/teams.js';
import { setRosterProvider } from '../data/roster.js';
import { hurt, injuryWeek, healAll } from './injuries.js';
import {
  PHASE, createLeague, applyResult, weekGames, userGame, userGames, gameForTeam, standings, seeding, divisionTable,
  isUserTeam, userTeamsOf, streakOf, meetingsBetween,
  regularSeasonOver, rebuildAll,
} from './league.js';
import { simResult, simPlayoff } from './simgame.js';
import { aroundTheLeague } from './around.js';
import { createPlayoffs, roundGames, advanceRound, simRound, winnerOf, roundName } from './playoffs.js';
import {
  STAGE, ageLeague, expireContracts, cpuContracts, cpuFreeAgency,
  startNextSeason, expiringFor,
} from './offseason.js';
import {
  readyDraft, createDraft, draftOrder, runCpuPicks, cpuPick, onTheClock, makePick, boardOf, lookOverall,
  scoutProspect, earnTrips, takeOffer, closeDraft, undrafted, rookieOfTheYear, rookiesOn,
} from './draft.js';
import { foundedIn, gameRecords, inReach, oldHands, readyBook, realStats, simStats } from './book.js';
import { clubOf, factsOf, fileGoals, fileSimmed, judge, mostValuable, payOwner, sayGoal, train as trainMan, worth } from './club.js';
import { fileKicks, seasonKicks } from './kicks.js';
import { frontPage } from './paper.js';
import { oldTitles } from '../data/legends.js';
import { save, load, clearSave, hasSave, listSlots, deleteSlot, nextFreeSlot, slotsFull, saveFailed } from './persist.js';

/**
 * The season controller — the only thing `main.js` talks to.
 *
 * Same shape as the commentary brain: one module owns the whole subsystem, the game asks it
 * questions and hands it results, and nothing in `game/` knows a career exists. That is what lets
 * exhibition play stay exactly what it was.
 *
 * The one hook into the rest of the game is `setRosterProvider`, installed while a career is
 * active and cleared the moment it is not.
 */

let league = null;
let offseason = null;

export const active = () => league !== null;
export const current = () => league;
export const stage = () => offseason?.stage ?? null;
/** Who a team lost to old age this spring. Empty once the career has been closed and reopened. */
export const retiredFrom = (team) => (offseason?.retired || []).filter((r) => r.team === team);

/** Point `rosterFor()` at the career's league. Cleared by `end()`. */
function install() {
  setRosterProvider((i) => league?.rosters[i] || null);
}

/**
 * Start a new career in a slot of its own.
 *
 * A career claims the lowest free slot at creation, and every autosave after that writes back to
 * the same one. Returns null when every slot is taken — the caller sends the player to the save
 * picker to free one rather than silently overwriting a league somebody was playing.
 */
export function begin(userTeams, seed, mode = 'solo', slot) {
  const target = slot ?? nextFreeSlot();
  if (target == null) return null;
  league = createLeague(userTeams, seed, mode);
  league.slot = target;
  offseason = null;
  rebuildAll(league);
  readyDraft(league);
  readyBook(league);
  install();
  save(league);
  return league;
}

/** Resume a saved career. With no slot given, the most recently saved one. */
export function resume(slot) {
  const l = load(slot);
  if (!l) return null;
  league = l;
  offseason = l.phase === PHASE.OFFSEASON ? { stage: l.offStage || STAGE.RESULTS, notes: [] } : null;
  // Depth charts and starters are DERIVED and are not saved — recompute or the game fields
  // whoever happened to be first in the players array.
  rebuildAll(league);
  // Makes whatever a career from before there were draft classes does not have yet.
  readyDraft(league);
  // And their years in the league, for one from before there was a record book.
  readyBook(league);
  install();
  return league;
}

export function end() {
  league = null;
  offseason = null;
  setRosterProvider(null);
}

export { hasSave, clearSave, nextFreeSlot, slotsFull, saveFailed };
// Named for what they are from the outside: the player has SAVES, not slots.
export { listSlots as listSaves, deleteSlot as deleteSave };
export const persist = () => league && save(league);

// ---------------------------------------------------------------------------------------------
// The regular season
// ---------------------------------------------------------------------------------------------

/** The primary franchise's fixture. Solo and co-op careers only ever have this one. */
export const thisWeek = () => (league ? userGame(league) : null);

/** Every human franchise's fixture this week — one entry when the two rivals meet. */
export const weekFixtures = () => (league ? userGames(league) : []);

/** A specific franchise's fixture. */
export const fixtureFor = (team) => (league ? gameForTeam(league, team) : null);

/** The franchises real people own, in seat order. */
export const franchises = () => (league ? userTeamsOf(league) : []);

/** How this career's games are played: 'solo', 'rival' or 'coop'. */
export const careerMode = () => league?.careerMode || 'solo';

/** True when both human franchises are in the same fixture — that game is head to head. */
export function isDerby(g) {
  if (!g || !league) return false;
  return isUserTeam(league, g.home) && isUserTeam(league, g.away) && g.home !== g.away;
}

/**
 * Play out everyone else's week and return the results, leaving the user's game alone.
 *
 * Called both when the player plays their game and when they sim it, so the league always moves
 * as one — a week where fifteen games resolved and one did not is a bug the standings will show.
 */
export function simOtherGames() {
  const rnd = stream(`week-${league.year}-${league.week}-${league.seed}`);
  const out = [];
  for (const g of weekGames(league)) {
    if (g.played) continue;
    if (isUserTeam(league, g.home) || isUserTeam(league, g.away)) continue;
    // Already decided if a halftime show talked about it. The score it heard is the score.
    const r = g.fh != null ? { hs: g.fh, as: g.fa } : simResult(league.rosters[g.home], league.rosters[g.away], rnd);
    applyResult(league, g, r.hs, r.as);
    simStats(league, g);
    out.push(g);
  }
  return out;
}

/**
 * Record a fixture's result — from the real engine, or from the model if it was simmed.
 *
 * Takes the game rather than looking it up, because in a rival career there may be two human
 * fixtures in a week and "the user's game" is ambiguous. `box` is [home, away], what everybody did in it.
 */
export function recordGame(g, homeScore, awayScore, box = null) {
  if (!g || g.played) return;
  applyResult(league, g, homeScore, awayScore);
  if (box) realStats(league, g, box);
  else simStats(league, g);
}

/**
 * Who was carried off. `lost` is [home, away], each a list of { id, what, games }. Called for a game
 * that was really played, so neither team also gets hurt by the weekly roll.
 */
export function recordInjuries(g, lost) {
  if (!league || !g) return;
  [g.home, g.away].forEach((t, i) => {
    for (const x of lost[i] || []) hurt(league, t, x.id, x.what, x.games);
  });
  league.playedLive = [...(league.playedLive || []), g.home, g.away];
}

function closeInjuries() {
  injuryWeek(league, league.playedLive);
  league.playedLive = [];
}

/** Sim one human fixture rather than playing it. */
export function simFixture(g) {
  if (!g || g.played) return null;
  const rnd = stream(`user-${league.year}-${league.week}-${g.home}-${league.seed}`);
  const r = simResult(league.rosters[g.home], league.rosters[g.away], rnd);
  applyResult(league, g, r.hs, r.as);
  simStats(league, g);
  paySimmed(g);
  return g;
}

const paySimmed = (g) => { for (const t of userTeamsOf(league)) if (g.home === t || g.away === t) fileSimmed(league, t, g); };

// ---------------------------------------------------------------------------------------------
// The club: goals, practice, and the paper. The rules are club.js's.
// ---------------------------------------------------------------------------------------------

/** Every field goal this team has tried this season, oldest first, as yards: minus for a miss. See season/kicks.js. */
export const kicksOf = (team) => (league ? seasonKicks(league, team) : []);
/** Tonight's, for both teams: [home, away]. Call it BEFORE the result is filed. */
export function recordKicks(g, sides) { if (league && g) [g.home, g.away].forEach((t, i) => fileKicks(league, t, sides[i])); }

/** What this franchise is trying to do in its next game, and what it has to spend. */
export const club = (team) => (league ? clubOf(league, team) : null);
/** This week's goals against a game in progress: [{ text, pts, now, n, done, blown, under }]. */
export function goalsNow(team, game, pace) {
  if (!league) return [];
  const facts = game && factsOf(game);
  return clubOf(league, team).goals.map((g) => ({ text: sayGoal(g, pace), pts: worth(g), ...judge(g, facts, pace) }));
}
/** The final whistle. Call it BEFORE the result is filed: a playoff result moves the calendar on. */
export const goalsDone = (team, game, pace) => (league ? fileGoals(league, team, factsOf(game), pace) : null);
export function train(team, id) { const r = trainMan(league, team, id); if (r.ok) persist(); return r; }
/** Last week as one franchise's local paper saw it. */
export const paper = (team) => (league ? frontPage(league, team) : null);

/** Sim every remaining human fixture this week. */
export function simAllUserGames() {
  for (const g of userGames(league)) simFixture(g);
}

// The single-franchise names, kept because the solo and co-op paths read better with them.
export const recordUserGame = (hs, as, box) => recordGame(userGame(league), hs, as, box);
export const simUserGame = () => simFixture(userGame(league));

/**
 * Close the week out and move on. Rolls into the playoffs when the slate is done.
 *
 * Returns what happened, so the hub can say it rather than the player having to spot it in a
 * table that silently changed.
 */
export function advanceWeek() {
  // Everyone's week resolves together — including any human fixture nobody chose to play, or the
  // standings would show a week where fifteen games happened and one did not.
  simAllUserGames();
  simOtherGames();
  closeInjuries();
  earnTrips(league, SEASON.SCOUT_WEEK);
  league.week++;
  if (regularSeasonOver(league)) {
    league.phase = PHASE.PLAYOFFS;
    league.playoffs = createPlayoffs(league);
    league.playoffs.games = roundGames(league.playoffs);
    persist();
    return { type: 'playoffs', seeds: league.playoffs.seeds };
  }
  persist();
  return { type: 'week', week: league.week };
}

// ---------------------------------------------------------------------------------------------
// The postseason
// ---------------------------------------------------------------------------------------------

export const playoffGame = () => {
  const po = league?.playoffs;
  if (!po || po.round > 3) return null;
  return po.games.find((g) => !g.played && (isUserTeam(league, g.home) || isUserTeam(league, g.away))) || null;
};

export const userAlive = () => {
  const po = league?.playoffs;
  if (!po) return false;
  if (po.round > 3) return isUserTeam(league, po.champion);
  return po.alive.some((c) => c.some((t) => isUserTeam(league, t)));
};

/** Record the user's playoff result, then resolve the rest of the round and advance the bracket. */
export function recordPlayoffGame(homeScore, awayScore) {
  const g = playoffGame();
  if (!g) return null;
  g.hs = homeScore;
  g.as = awayScore;
  g.played = true;
  return closeRound();
}

/**
 * Finish the current round: sim what is left, advance, and deal the next one.
 *
 * A playoff game cannot end level, so a user game that somehow did gets nudged — an unresolved
 * bracket is worse than a slightly arbitrary winner.
 */
export function closeRound() {
  const po = league.playoffs;
  const rnd = stream(`po-${league.year}-${po.round}-${league.seed}`);

  for (const g of po.games) {
    if (g.played && g.hs === g.as) g.hs += 3;
  }
  simRound(league, po.games, rnd);
  if (po.games.some((g) => !g.played)) return { type: 'waiting' };

  closeInjuries();
  const finished = po.games.slice();
  const wasRound = po.round;
  advanceRound(po, finished);

  if (po.round > 3) {
    finishSeason();
    return { type: 'champion', champion: po.champion, runnerUp: po.runnerUp, games: finished, round: wasRound };
  }
  po.games = roundGames(po);
  persist();
  return { type: 'round', round: po.round, name: roundName(po.round), games: finished, previous: wasRound };
}

/** Sim the user's own playoff game rather than playing it, then close the round out. */
export function simUserPlayoffGame() {
  const g = playoffGame();
  if (!g) return null;
  const rnd = stream(`upo-${league.year}-${league.playoffs.round}-${league.seed}`);
  const r = simPlayoff(league.rosters[g.home], league.rosters[g.away], rnd);
  g.hs = r.hs;
  g.as = r.as;
  g.played = true;
  paySimmed(g);
  closeRound();
  return g;
}

/** Sim a playoff round the user is not in. */
export function simPlayoffRound() {
  return closeRound();
}

// ---------------------------------------------------------------------------------------------
// The offseason
// ---------------------------------------------------------------------------------------------

function finishSeason() {
  healAll(league);
  const po = league.playoffs;
  const final = po.past?.[po.past.length - 1]?.[0];
  league.history.push({
    year: league.year,
    champion: po.champion,
    runnerUp: po.runnerUp,
    ...(final ? { score: `${Math.max(final.hs, final.as)}-${Math.min(final.hs, final.as)}` } : {}),
    // One record line per human franchise, so a rival career's history reads as a rivalry.
    records: userTeamsOf(league).map((t) => {
      const r = league.records[t];
      return { team: t, record: `${r.w}-${r.l}${r.t ? `-${r.t}` : ''}`, won: po.champion === t };
    }),
    userRecord: (() => {
      const r = league.records[league.userTeam];
      return `${r.w}-${r.l}${r.t ? `-${r.t}` : ''}`;
    })(),
    userWon: isUserTeam(league, po.champion),
    rookie: rookieOfTheYear(league),
    mvp: mostValuable(league),
  });
  for (const t of userTeamsOf(league)) payOwner(league, t);
  league.phase = PHASE.OFFSEASON;
  offseason = { stage: STAGE.RESULTS, notes: [], retired: [], expiring: [] };
  league.offStage = STAGE.RESULTS;
  persist();
}

/**
 * Step the offseason one stage on. Each call does one stage's work and returns what it did, so
 * the UI can show the player what changed instead of jumping them to a different roster.
 *
 * Every stage runs for EVERY human franchise. In a rival career both people re-sign, both work the
 * market and both draft off the same board — a stage that silently only covered franchise one
 * would leave player two's expiring contracts to walk without him ever seeing them.
 */
export function advanceOffseason() {
  if (!offseason) return null;
  const s = offseason.stage;

  if (s === STAGE.RESULTS) {
    offseason.retired = ageLeague(league);
    offseason.stage = STAGE.AGING;
  } else if (s === STAGE.AGING) {
    expireContracts(league);
    offseason.expiring = userTeamsOf(league).flatMap((t) => expiringFor(league, t));
    offseason.stage = STAGE.RESIGN;
  } else if (s === STAGE.RESIGN) {
    // Whatever nobody re-signed hits the market alongside everyone else's castoffs.
    for (const t of userTeamsOf(league)) {
      const roster = league.rosters[t];
      for (const p of roster.players.filter((x) => x.years <= 0)) {
        roster.players = roster.players.filter((x) => x !== p);
        league.freeAgents.push(p);
      }
    }
    rebuildAll(league);
    cpuContracts(league);
    offseason.stage = STAGE.FREE_AGENCY;
  } else if (s === STAGE.FREE_AGENCY) {
    cpuFreeAgency(league, draftOrder(league));
    readyDraft(league);
    if (league.draftClass) league.draftClass.combine = true;
    earnTrips(league, SEASON.SCOUT_COMBINE);
    offseason.stage = STAGE.COMBINE;
  } else if (s === STAGE.COMBINE) {
    // Nobody picks yet. The draft screen calls `draftTick` so that the picks come in one at a time.
    league.draft = createDraft(league, draftOrder(league));
    offseason.stage = STAGE.DRAFT;
  } else if (s === STAGE.DRAFT) {
    // Finish any picks left, then mark everybody's homework.
    let guard = 0;
    while (onTheClock(league.draft) !== null && guard++ < 300) {
      if (isUserTeam(league, onTheClock(league.draft))) autoPickForUser();
      runCpuPicks(league, league.draft);
    }
    closeDraft(league);
    offseason.stage = STAGE.CLASS;
  } else if (s === STAGE.CLASS) {
    undrafted(league);
    const cut = startNextSeason(league);
    rebuildAll(league);
    offseason = null;
    league.offStage = null;
    persist();
    return { stage: STAGE.DONE, year: league.year, cut };
  }

  league.offStage = offseason.stage;
  persist();
  return { stage: offseason.stage, ...offseason };
}

/** If a player skips their pick, take the best scouted man rather than stalling the draft. */
export function autoPickForUser() {
  const d = league.draft;
  if (!d || !isUserTeam(league, onTheClock(d))) return null;
  // By what THIS franchise's scouts think, so the work still counts if you let the computer pick.
  const me = onTheClock(d);
  const best = d.prospects.slice().sort((a, b) => lookOverall(b, me) - lookOverall(a, me))[0];
  const taken = best ? makePick(league, d, best.id) : null;
  persist();
  return taken;
}

/** One computer pick, for a draft screen that is showing them as they happen. */
export const draftTick = () => (league?.draft ? cpuPick(league, league.draft) : null);
/** All of them, up to the next person's turn. */
export const draftSkip = () => (league?.draft ? runCpuPicks(league, league.draft) : []);
export const acceptOffer = () => { const o = takeOffer(league); if (o) persist(); return o; };
export const scout = (team, id) => { const r = scoutProspect(league, team, id); if (r.ok) persist(); return r; };
export { boardOf };

/** A person makes a pick. */
export function pickFor(playerId) {
  const d = league.draft;
  if (!d || !isUserTeam(league, onTheClock(d))) return null;
  const taken = makePick(league, d, playerId);
  persist();
  return taken;
}


// ---------------------------------------------------------------------------------------------
// What the booth is told
// ---------------------------------------------------------------------------------------------

/**
 * The season and career facts for one fixture, as a PLAIN RECORD.
 *
 * This is the whole interface between the league and the announcers, and it is deliberately flat
 * data rather than a live handle. `commentary/` may not import `season/` — same rule as the game
 * itself, for the same reason: the booth READS the world, it never reaches into it. Handing it a
 * fact record is exactly how `PlaySummary` already works for a single play.
 *
 * Returns null outside a career, and the booth then behaves exactly as it did before any of this
 * existed — an exhibition has no season to talk about.
 */
/**
 * Rounds in the bracket, derived rather than typed: eight seeds a conference halve down to one
 * champion each, plus the Blitz Bowl. Changing PLAYOFF_SEEDS changes this on its own.
 */
const PLAYOFF_ROUNDS = Math.log2(SEASON.PLAYOFF_SEEDS) + 1;

/**
 * How many games back of the last playoff place a team sits, in the standings sense.
 *
 * Negative when they are inside the field, so one number covers both "comfortably in" and "needs
 * a miracle" and the booth can compare it against the games remaining.
 */
function gamesBackOfCut(league, idx, table) {
  const cut = table[SEASON.PLAYOFF_SEEDS - 1];
  const at = table.findIndex((r) => r.idx === idx);
  if (!cut || at < 0) return 0;
  const me = table[at];
  // Winning the division is the other way in, and often the shorter one.
  const rivals = league.teamsNow ? [] : divisionTable(league, idx).filter((r) => r.idx !== idx);
  const lead = rivals.length ? ((rivals[0].w - me.w) + (me.l - rivals[0].l)) / 2 : Infinity;
  // The standard half-game convention: a game back is a win for them and a loss for you.
  return Math.min(lead, ((cut.w - me.w) + (me.l - cut.l)) / 2);
}

/** How far into the year it is, counting the playoffs: what the weather goes by. */
export const skyWeek = () => (league.phase === PHASE.PLAYOFFS && league.playoffs ? SEASON.WEEKS + league.playoffs.round : league.week);

export function broadcastContext(homeTeam, awayTeam) {
  if (!league) return null;
  const po = league.playoffs;
  const round = league.phase === PHASE.PLAYOFFS && po ? roundName(po.round) : null;

  const side = (idx) => {
    const rec = league.records[idx] || { w: 0, l: 0, t: 0 };
    const t = TEAMS[idx];
    // Before this career began, and in it.
    const titles = [...oldTitles(t.abbr).map((year) => ({ year })), ...(league.history || []).filter((h) => h.champion === idx)];
    const seeds = po ? po.seeds[t.conf] : null;
    const table = standings(league, t.conf);
    return {
      idx,
      abbr: t.abbr,
      city: t.city,
      name: t.name,
      w: rec.w, l: rec.l, t: rec.t,
      record: `${rec.w}-${rec.l}${rec.t ? `-${rec.t}` : ''}`,
      streak: streakOf(league, idx),
      // Where they sit in their own conference, 1-based. The single most quotable season fact.
      place: table.findIndex((r) => r.idx === idx) + 1,
      seed: seeds ? seeds.indexOf(idx) + 1 || null : null,
      titles: titles.length,
      lately: titles.filter((h) => h.year > league.year - 10).length,
      est: foundedIn(league, idx),
      // Who could move up the record book today, and the old men of the team.
      reach: inReach(league, idx),
      hands: oldHands(league, idx),
      lastTitle: titles.length ? titles[titles.length - 1].year : null,
      // Seasons since they last won it. Null when they never have — a drought needs a start.
      drought: titles.length ? league.year - titles[titles.length - 1].year : null,
      human: isUserTeam(league, idx),
      // This year's draft picks, so the booth can tell you who the new man is when he does something.
      rookies: rookiesOn(league, idx).filter((p) => p.drafted.round === 1)
        .map((p) => ({ first: p.name.first, last: p.name.last, pick: p.drafted.pick, college: p.college })),
      // Are they still playing for anything? Where they sit against the playoff cut, in GAMES,
      // with the games they have left to make it up. Negative means they are inside the field.
      //
      // This is the half of "the game matters" that isn't the calendar. Week fifteen between two
      // teams already out is a smaller game than week five between two contenders, and without
      // this the booth would have got louder simply because the year was late.
      backFromCut: gamesBackOfCut(league, idx, seeding(league, t.conf)),
      // And in the division: the four teams you see twice a year.
      div: divisionName(t),
      divPlace: divisionTable(league, idx).findIndex((r) => r.idx === idx) + 1,
      from: t.from || null,
      gamesLeft: Math.max(0, SEASON.WEEKS - league.week),
    };
  };

  const h2h = meetingsBetween(league, homeTeam, awayTeam);
  return {
    active: true,
    // Everybody else's afternoon, as it stands at halftime of this one.
    around: aroundTheLeague(league, homeTeam, awayTeam),
    year: league.year,
    week: league.week + 1,
    skyWeek: skyWeek(),
    weeks: SEASON.WEEKS,
    phase: league.phase,
    round,
    // Which playoff round, 0-based, or null in the regular season. The NAME is for the templates;
    // the booth needs the number to know that a semi-final is bigger than a first round.
    poRound: league.phase === PHASE.PLAYOFFS && po ? po.round : null,
    poRounds: PLAYOFF_ROUNDS,
    // What the game is worth. The booth should not call a week-three game the way it calls a final.
    stakes: league.phase !== PHASE.PLAYOFFS ? 'regular'
      : po && po.round >= PLAYOFF_ROUNDS - 1 ? 'blitzbowl'
        : 'playoff',
    seasonsPlayed: (league.history || []).length,
    // The single-game marks. They only count when everybody else's do.
    gameRecords: league.phase === PHASE.REGULAR ? gameRecords(league) : [],
    division: sameDivision(homeTeam, awayTeam) ? divisionName(TEAMS[homeTeam]) : null,
    home: side(homeTeam),
    away: side(awayTeam),
    h2h: h2h
      ? {
        games: h2h.games,
        homeWins: h2h.wins[homeTeam] || 0,
        awayWins: h2h.wins[awayTeam] || 0,
        lastYear: h2h.lastYear,
        lastWinner: h2h.lastWinner,
        // Seasons since the loser of the series last won one. Where "they own them" comes from.
        homeDrought: h2h.wins[homeTeam] ? null : h2h.games,
        awayDrought: h2h.wins[awayTeam] ? null : h2h.games,
      }
      : null,
  };
}

// Re-exported for the UI and the tests.
export { STAGE, PHASE, standings, roundName, winnerOf, onTheClock };
export const teamName = (i) => `${TEAMS[i].city} ${TEAMS[i].name}`;
export const seasonWeeks = SEASON.WEEKS;

/**
 * A one-line description of a saved career, for the menus.
 *
 * Built from the SLOT META, never by loading the league. This used to `load()` — half a megabyte
 * of JSON parsed on every frame that drew the mode menu.
 */
export function slotSummary(meta) {
  if (!meta) return null;
  const where = meta.phase === PHASE.OFFSEASON ? `${meta.year} offseason`
    : meta.phase === PHASE.PLAYOFFS ? `${meta.year} playoffs`
      : `${meta.year}, week ${Math.min(meta.week + 1, SEASON.WEEKS)}`;
  const who = meta.names.join('  vs  ');
  const rec = meta.teams.length === 1 ? `, ${meta.record}` : '';
  const cups = meta.titles ? `  ·  ${meta.titles} Blitz Bowl${meta.titles === 1 ? '' : 's'}` : '';
  return `${who} — ${where}${rec}${cups}`;
}

/** The most recently saved career, described in one line. Null when there are none. */
export function saveSummary() {
  return slotSummary(listSlots()[0]);
}

/** What kind of career a saved slot holds, for the picker's badge. */
export const MODE_LABEL = { solo: 'SOLO', coop: 'CO-OP', rival: 'RIVALS' };

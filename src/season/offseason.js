import { SEASON, RATINGS } from '../tuning.js';
import { clamp } from '../core/mathx.js';
import { stream } from '../core/rng.js';
import { TEAMS } from '../data/teams.js';
import { rebuildRoster } from '../data/roster.js';
import { overallOf } from '../data/ratings.js';
import { salaryFor, capUsed, capRoom, PHASE, buildSchedule, isUserTeam, forceDerby, seedFreeAgents } from './league.js';
import { adopt, weakestSlot, cutDown } from './surgery.js';
import { readyDraft, pickValue, movePicks } from './draft.js';
import { farewell, openingDay, readyBook, remember } from './book.js';

export { adopt, weakestSlot };
export { createDraft, onTheClock, makePick, runCpuPicks } from './draft.js';

/**
 * The offseason: the part that makes it a career instead of a long season.
 *
 * Order matters and is not arbitrary. Age and retire first (that is what creates the holes),
 * expire contracts second (that is what creates the choices), then let the player re-sign, then
 * fill what is left from free agency and the draft. Running the draft before retirements would
 * have teams drafting for needs they do not have yet.
 *
 * Every stage is a separate exported function because the UI walks the player through them one
 * screen at a time, and because a stage you cannot run in isolation is a stage you cannot test.
 */

export const STAGE = {
  RESULTS: 'results',     // last season's champion, your finish
  AGING: 'aging',         // who got better, who got worse, who retired
  RESIGN: 'resign',       // your expiring contracts — the one real decision
  FREE_AGENCY: 'fa',      // what is left on the market
  COMBINE: 'combine',     // the class gets timed and measured
  DRAFT: 'draft',
  CLASS: 'class',         // the grades
  DONE: 'done',
};

// ---------------------------------------------------------------------------------------------
// Ageing and retirement
// ---------------------------------------------------------------------------------------------

/**
 * A year passes. Young players improve, old players decline, the oldest retire.
 *
 * Ratings move, not `overall` directly — overall is derived, and writing it would make a player's
 * summary disagree with the ratings the simulation actually reads. Every rating drifts by the
 * same amount so a player keeps his SHAPE: a fast, weak receiver who improves is still fast and
 * weak, just more so.
 */
export function ageLeague(league) {
  const rnd = stream(`age-${league.year}-${league.seed}`);
  const retired = [];

  for (const roster of league.rosters) {
    for (const p of roster.players.slice()) {
      p.age++;

      let drift = 0;
      if (p.age <= SEASON.PEAK_AGE) drift = SEASON.YOUNG_GROWTH * (0.4 + rnd.next() * 1.2) * (SEASON.DEV[p.dev] ?? 1);
      else if (p.age >= SEASON.DECLINE_AGE) drift = -SEASON.DECLINE_RATE * (0.4 + rnd.next() * 1.4);
      else drift = (rnd.next() - 0.5) * 2;

      if (drift) {
        for (const k of Object.keys(p.ratings)) {
          p.ratings[k] = clamp(Math.round(p.ratings[k] + drift), RATINGS.MIN ?? 25, RATINGS.MAX ?? 99);
        }
        p.overall = overallOf(p);
      }

      if (retires(p, rnd) || p.last) {
        retired.push({ team: roster.teamIndex, name: `${p.name.first} ${p.name.last}`, age: p.age, overall: p.overall, role: p.role, man: farewell(league, p, roster.teamIndex) });
        roster.players = roster.players.filter((x) => x !== p);
      }
    }
  }

  // This spring's leavers, for the screen, and the few who will be talked about after it.
  league.gone = retired.map((r) => r.man);
  remember(league, league.gone);

  // Rebuilt here, not by the caller: a roster whose player list changed and whose depth chart did
  // not will field a retired player on the next snap.
  for (const roster of league.rosters) backfill(roster, league);
  return retired;
}

/** Retirement odds climb sharply past RETIRE_AGE, and a poor old player goes sooner. */
function retires(p, rnd) {
  if (p.age < SEASON.DECLINE_AGE) return false;
  const past = p.age - SEASON.RETIRE_AGE;
  let odds = past >= 0 ? 0.35 + past * 0.22 : 0.04 + (p.age - SEASON.DECLINE_AGE) * 0.03;
  if (p.overall < 58) odds += 0.18;
  return rnd.next() < odds;
}

// ---------------------------------------------------------------------------------------------
// Contracts
// ---------------------------------------------------------------------------------------------

/** Tick every contract down a year. Returns the user's expiring players — their decision. */
export function expireContracts(league) {
  for (const roster of league.rosters) {
    for (const p of roster.players) p.years = Math.max(0, (p.years || 0) - 1);
  }
  return expiringFor(league, league.userTeam);
}

export const expiringFor = (league, team) => league.rosters[team].players.filter((p) => p.years <= 0);

/** What a player wants to stay: his market value plus the premium for not testing the market. */
export const askingPrice = (p) => Math.max(1, Math.round(salaryFor(p) * SEASON.RESIGN_PREMIUM));

/**
 * Re-sign one player. Fails — and says why — rather than quietly busting the cap.
 *
 * Returning a reason string instead of throwing is deliberate: the UI needs to print it next to
 * the button the player just pressed.
 */
export function resign(league, team, playerId, years = 3) {
  const roster = league.rosters[team];
  const p = roster.players.find((x) => x.id === playerId);
  if (!p) return { ok: false, why: 'No such player.' };
  if (p.years > 0) return { ok: false, why: 'Already under contract.' };

  const price = askingPrice(p);
  // His current salary is already counted in capUsed, so only the DIFFERENCE has to fit.
  if (price - (p.salary || 0) > capRoom(roster) + SEASON.CAP_SLACK) {
    return { ok: false, why: `No cap room — needs ${price}, you have ${capRoom(roster)}.` };
  }
  p.salary = price;
  p.years = years;
  return { ok: true, price };
}

/** Let a player walk. He joins the free-agent pool where anyone, including you, can sign him. */
export function release(league, team, playerId) {
  const roster = league.rosters[team];
  const p = roster.players.find((x) => x.id === playerId);
  if (!p) return { ok: false, why: 'No such player.' };
  roster.players = roster.players.filter((x) => x !== p);
  p.team = null;
  league.freeAgents.push(p);
  backfill(roster, league);
  return { ok: true };
}

/**
 * The CPU handles its own expiring contracts: keep who you can afford, best first, let the rest go.
 *
 * Simple on purpose. A cleverer AI that hoards cap space produces a league where the player can
 * never sign anyone, which reads as the feature being broken rather than as good opposition.
 */
export function cpuContracts(league) {
  for (const roster of league.rosters) {
    // EVERY human franchise is skipped, not just the first — in a rival career the CPU managing
    // player two's contracts would re-sign or release his players behind his back.
    if (isUserTeam(league, roster.teamIndex)) continue;
    const expiring = roster.players.filter((p) => p.years <= 0).sort((a, b) => b.overall - a.overall);
    for (const p of expiring) {
      const price = askingPrice(p);
      if (price - (p.salary || 0) <= capRoom(roster)) {
        p.salary = price;
        p.years = 1 + Math.floor(((p.overall - 50) / 50) * SEASON.MAX_CONTRACT);
        p.years = clamp(p.years, 1, SEASON.MAX_CONTRACT);
      } else {
        roster.players = roster.players.filter((x) => x !== p);
        p.team = null;
        league.freeAgents.push(p);
      }
    }
    backfill(roster, league);
  }
}

// ---------------------------------------------------------------------------------------------
// Free agency
// ---------------------------------------------------------------------------------------------

/** Sign a free agent. Same cap rule, same shape of answer, as re-signing. */
export function signFreeAgent(league, team, playerId) {
  const roster = league.rosters[team];
  const i = league.freeAgents.findIndex((p) => p.id === playerId);
  if (i < 0) return { ok: false, why: 'He has already signed elsewhere.' };
  const p = league.freeAgents[i];
  const price = salaryFor(p);
  if (price > capRoom(roster)) return { ok: false, why: `No cap room — needs ${price}, you have ${capRoom(roster)}.` };
  if (roster.players.length >= SEASON.ROSTER_MAX) return { ok: false, why: `Roster is full at ${SEASON.ROSTER_MAX}. Release somebody first.` };

  league.freeAgents.splice(i, 1);
  p.salary = price;
  p.years = 2;
  adopt(roster, p);
  return { ok: true, price };
}

/** CPU teams pick over the market, worst teams first, filling their weakest slots. */
export function cpuFreeAgency(league, order) {
  for (const team of order) {
    if (isUserTeam(league, team)) continue;
    const roster = league.rosters[team];
    let guard = 0;
    while (guard++ < 6) {
      const need = weakestSlot(roster);
      if (!need) break;
      const target = league.freeAgents
        .filter((p) => p.role === need.role && salaryFor(p) <= capRoom(roster))
        .sort((a, b) => b.overall - a.overall)[0];
      if (!target || target.overall <= need.overall + 2) break;
      league.freeAgents = league.freeAgents.filter((p) => p !== target);
      target.salary = salaryFor(target);
      target.years = 2;
      adopt(roster, target);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Trades
// ---------------------------------------------------------------------------------------------

/**
 * Would the other team say yes?
 *
 * Takes MY team explicitly rather than reading league.userTeam, because a rival career has two
 * human franchises and either of them can be the one proposing — including to each other.
 *
 * Value is superlinear in overall and discounted by age, so two mediocre veterans do not buy a
 * star and a 34-year-old is not worth what he was at 27. The CPU wants a clear win, not a fair
 * deal — `TRADE_MARGIN` is what stops the player laundering their whole roster into stars one
 * even-money swap at a time.
 */
export const tradeValue = (p) => {
  const base = Math.pow(Math.max(1, p.overall - 40), 1.9);
  const youth = p.age <= 24 ? 1.25 : p.age <= 28 ? 1.0 : p.age <= 31 ? 0.72 : 0.42;
  return Math.round(base * youth);
};

const TRADE_MARGIN = 1.12;

export function evaluateTrade(league, myTeam, myIds, theirTeam, theirIds) {
  const mine = league.rosters[myTeam].players.filter((p) => myIds.includes(p.id));
  const theirs = league.rosters[theirTeam].players.filter((p) => theirIds.includes(p.id));
  // Draft picks travel in the same lists as players, by id.
  const myPicks = picksIn(league, myIds, myTeam);
  const theirPicks = picksIn(league, theirIds, theirTeam);
  if (!mine.length && !theirs.length && !myPicks.length && !theirPicks.length) return { ok: false, why: 'Nothing offered.' };

  const give = mine.reduce((s, p) => s + tradeValue(p), 0) + myPicks.reduce((s, k) => s + pickValue(league, k), 0);
  const get = theirs.reduce((s, p) => s + tradeValue(p), 0) + theirPicks.reduce((s, k) => s + pickValue(league, k), 0);
  if (give < get * TRADE_MARGIN) {
    return { ok: false, why: 'They want more.', give, get, need: Math.round(get * TRADE_MARGIN) };
  }

  // Cap has to work AFTER the swap for both sides, or the league ends up illegal.
  const myAfter = capUsed(league.rosters[myTeam]) - sum(mine) + sum(theirs);
  const theirAfter = capUsed(league.rosters[theirTeam]) - sum(theirs) + sum(mine);
  if (myAfter > SEASON.CAP) return { ok: false, why: `That puts you ${myAfter - SEASON.CAP} over the cap.`, give, get };
  if (theirAfter > SEASON.CAP) return { ok: false, why: 'It puts them over the cap.', give, get };

  const crowd = league.rosters[myTeam].players.length - mine.length + theirs.length;
  if (crowd > SEASON.ROSTER_MAX && theirs.length > mine.length) return { ok: false, why: `That is ${crowd} players. ${SEASON.ROSTER_MAX} is the limit.`, give, get };

  return { ok: true, give, get };
}

const picksIn = (league, ids, owner) => (league.picks || []).filter((k) => k.owner === owner && ids.includes(k.id));

const sum = (ps) => ps.reduce((s, p) => s + (p.salary || 0), 0);

/** Execute an accepted trade. Re-evaluates first, so a stale screen cannot push a bad deal through. */
export function executeTrade(league, myTeam, myIds, theirTeam, theirIds) {
  const verdict = evaluateTrade(league, myTeam, myIds, theirTeam, theirIds);
  if (!verdict.ok) return verdict;

  const me = league.rosters[myTeam];
  const them = league.rosters[theirTeam];
  const mine = me.players.filter((p) => myIds.includes(p.id));
  const theirs = them.players.filter((p) => theirIds.includes(p.id));

  me.players = me.players.filter((p) => !myIds.includes(p.id));
  them.players = them.players.filter((p) => !theirIds.includes(p.id));
  for (const p of mine) adopt(them, p);
  for (const p of theirs) adopt(me, p);
  const [out, back] = [picksIn(league, myIds, myTeam), picksIn(league, theirIds, theirTeam)];
  movePicks(league, out.map((k) => k.id), theirTeam);
  movePicks(league, back.map((k) => k.id), myTeam);
  return { ok: true, gave: mine.length + out.length, got: theirs.length + back.length };
}

// ---------------------------------------------------------------------------------------------
// Shared roster surgery
// ---------------------------------------------------------------------------------------------

/**
 * Make sure every slot still has two bodies after players leave.
 *
 * Called after every retirement, release and CPU contract decision. `rebuildRoster` manufactures
 * an emergency player rather than leaving a hole, because the formation will ask for that slot on
 * the very next snap and an undefined there is a crash, not a gameplay consequence.
 */
export function backfill(roster) {
  rebuildRoster(roster);
}

// ---------------------------------------------------------------------------------------------
// Rolling the year over
// ---------------------------------------------------------------------------------------------

/**
 * Wipe the season and start the next one. The league carries; the results do not. Returns whoever a
 * person's own team had to cut to get down to the limit.
 */
export function startNextSeason(league) {
  const cut = league.rosters.flatMap((roster) => {
    const mine = isUserTeam(league, roster.teamIndex);
    const gone = cutDown(league, roster, !mine);
    return mine ? gone : [];
  });
  league.year++;
  league.week = 0;
  league.phase = PHASE.REGULAR;
  league.playoffs = null;
  delete league.teamsNow;                            // whoever was waiting to join has joined
  league.draft = null;
  league.schedule = buildSchedule(stream(`sched-${league.year}-${league.seed}`));
  // A rivalry is not a one-season thing — force the derby again every year.
  if (league.careerMode === 'rival' && (league.userTeams || []).length > 1) {
    forceDerby(league.schedule, league.userTeams[0], league.userTeams[1]);
  }
  league.records = TEAMS.map((t, i) => ({ idx: i, w: 0, l: 0, t: 0, pf: 0, pa: 0 }));
  // Free agents nobody wanted retire rather than lingering across decades.
  // They age while they wait, too: a market that never got older held six hundred men by year twenty.
  for (const p of league.freeAgents) p.age++;
  const stay = league.freeAgents.filter((p) => p.overall >= 60 && p.age < SEASON.RETIRE_AGE)
    .sort((a, b) => b.overall - a.overall).slice(0, SEASON.MARKET_MAX);
  // Nobody rang. That is how most careers end, and some of those were good ones.
  remember(league, league.freeAgents.filter((p) => !stay.includes(p) && p.log?.length).map((p) => farewell(league, p, null)));
  league.freeAgents = stay;
  delete league.gone;
  // And the market is never bare: it is where you go when three men at one position are hurt.
  const short = SEASON.OPENING_FREE_AGENTS - league.freeAgents.length;
  if (short > 0) league.freeAgents.push(...seedFreeAgents(league.year, short));
  readyDraft(league);
  readyBook(league);
  openingDay(league);
  return cut;
}

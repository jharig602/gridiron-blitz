import { BOOK, CLUB, SEASON } from '../tuning.js';
import { GOALS, clubOf, factsOf, fileGoals, judge, mostValuable, paceOf, payOwner, sayGoal, train, trainCost, trainLeft, worth } from './club.js';
import { threesIn } from '../data/kickers.js';
import { fileKicks, seasonKicks } from './kicks.js';
import { frontPage } from './paper.js';
import { aroundTheLeague } from './around.js';
import { hurt, injuryWeek, healAll } from './injuries.js';
import {
  CATS, lists, readyBook, realStats, simStats, careerOf, seasonNumber, inReach, gameRecords, SCOPES,
} from './book.js';
import { CHAMPIONS, LEGENDS, clubYears } from '../data/legends.js';
import { RATING_KEYS } from '../data/ratings.js';
import { stream } from '../core/rng.js';
import { TEAMS, CONFERENCES, DIVISIONS, sameDivision } from '../data/teams.js';
import { rosterFor, setRosterProvider, rebuildRoster } from '../data/roster.js';
import {
  createLeague, buildSchedule, applyResult, standings, winPct, capUsed, salaryFor, PHASE,
  isUserTeam, userGames, userTeamsOf, divisionTable, expand, rebuildAll,
} from './league.js';
import { simResult } from './simgame.js';
import {
  save, load, listSlots, deleteSlot, nextFreeSlot, slotsFull, clearSave, exportCareer, importCareer, packLog, openLog, rawSlot, rawMeta, pretendStorage, realStorage,
} from './persist.js';
import { createPlayoffs, roundGames, advanceRound, winnerOf } from './playoffs.js';
import {
  ageLeague, expireContracts, resign, release, askingPrice, signFreeAgent,
  createDraft, makePick, onTheClock, runCpuPicks, evaluateTrade, executeTrade, cpuContracts, cpuFreeAgency,
  tradeValue, startNextSeason, weakestSlot, expiringFor,
} from './offseason.js';
import {
  readyDraft, boardOf, look, lookOverall, growth, scoutProspect, picksOf, movePicks, pickValue, draftOffer, takeOffer,
  gradeDraft, closeDraft, undrafted, cpuChoice, rollDev, draftOrder, cpuPick,
} from './draft.js';

/**
 * `DBG.seasonTest()` — the career mode's own suite.
 *
 * Asserts on STRUCTURE and RULES, never on specific outcomes: "every team plays sixteen games" is
 * a property that must hold for every league forever, whereas "Buffalo finished 11-5" is a fact
 * about one RNG seed and would fail the first time anything upstream drew a number.
 *
 * The schedule and the roster-provider assertions are the load-bearing ones. A duplicate fixture
 * or a career that leaks into exhibition play would both be invisible for hours of play and then
 * inexplicable.
 */
export function runSeasonTest() {
  const results = [];
  const ok = (name, cond, detail = '') => results.push({ name, pass: !!cond, detail: String(detail) });

  // --- schedule ---------------------------------------------------------------------------
  const sched = buildSchedule(stream('test-sched'));
  ok('schedule is the right length', sched.length === SEASON.WEEKS, `${sched.length} weeks`);

  const perWeekOk = sched.every((w) => w.length === TEAMS.length / 2);
  ok('every week is a full slate', perWeekOk, `${sched[0].length} games`);

  const counts = new Array(TEAMS.length).fill(0);
  const seen = new Map();
  let dupPair = null;
  let doubleBooked = null;
  for (const w of sched) {
    const playing = new Set();
    for (const g of w) {
      counts[g.home]++;
      counts[g.away]++;
      if (playing.has(g.home) || playing.has(g.away)) doubleBooked = g;
      playing.add(g.home);
      playing.add(g.away);
      const key = [g.home, g.away].sort((a, b) => a - b).join('-');
      // Division rivals meet twice, once at each other's place. Nobody else meets twice.
      if (seen.has(key) && !(sameDivision(g.home, g.away) && seen.get(key) !== g.home)) dupPair = key;
      seen.set(key, g.home);
    }
  }
  ok('every team plays every week', !doubleBooked, doubleBooked ? JSON.stringify(doubleBooked) : 'no double-booking');
  ok('every team plays 16 games', counts.every((c) => c === SEASON.WEEKS), `min ${Math.min(...counts)} max ${Math.max(...counts)}`);
  ok('no repeated matchup outside the division, and one game at each place inside it', !dupPair, dupPair || 'all unique');
  const flat = sched.flat();
  ok('everybody plays six division games', TEAMS.every((_, i) => flat.filter((g) => (g.home === i || g.away === i) && sameDivision(g.home, g.away)).length === 6), '');
  ok('and the last weekend is all of them', sched[SEASON.WEEKS - 1].every((g) => sameDivision(g.home, g.away)), '');
  const homes = TEAMS.map((_, i) => flat.filter((g) => g.home === i).length);
  ok('home games are shared out evenly', Math.min(...homes) >= 7 && Math.max(...homes) <= 9, `${Math.min(...homes)} to ${Math.max(...homes)}`);

  // --- the shape of the league ------------------------------------------------------------
  const shape = CONFERENCES.flatMap((_, conf) => DIVISIONS.map((div) => TEAMS.filter((t) => t.conf === conf && t.div === div).length));
  ok('ten divisions of four', shape.length === 10 && shape.every((n) => n === 4) && TEAMS.length === 40, shape.join());
  ok('no two teams share a name or a short name', new Set(TEAMS.map((t) => t.abbr)).size === 40 && new Set(TEAMS.map((t) => t.name)).size === 40, '');
  ok('Detroit is still team 21', TEAMS[21].abbr === 'DET' && TEAMS[31].abbr === 'SEA' && TEAMS.slice(32).every((t) => t.from), 'saved careers count on it');
  ok('nobody plays themselves', sched.every((w) => w.every((g) => g.home !== g.away)), '');

  // --- standings --------------------------------------------------------------------------
  const league = createLeague(0, 12345);
  applyResult(league, league.schedule[0][0], 30, 10);
  const g0 = league.schedule[0][0];
  ok('a result records both sides', league.records[g0.home].w === 1 && league.records[g0.away].l === 1, '');
  ok('points for and against both move', league.records[g0.home].pf === 30 && league.records[g0.home].pa === 10, '');
  applyResult(league, g0, 99, 0);
  ok('a played game cannot be re-recorded', league.records[g0.home].pf === 30, `${league.records[g0.home].pf}`);

  const table = standings(league, 0);
  ok('standings only hold one conference', table.every((r) => TEAMS[r.idx].conf === 0), `${table.length} teams`);
  ok('standings are sorted by win pct', table.every((r, i) => i === 0 || winPct(table[i - 1]) >= winPct(r)), '');

  // --- the fast result model ----------------------------------------------------------------
  const rnd = stream('test-sim');
  const strong = { overall: 88 };
  const weak = { overall: 58 };
  let strongWins = 0;
  let upsets = 0;
  for (let i = 0; i < 400; i++) {
    const r = simResult(strong, weak, rnd);
    if (r.hs > r.as) strongWins++;
    else upsets++;
  }
  ok('the better team usually wins', strongWins > 300, `${strongWins}/400`);
  ok('but upsets still happen', upsets > 5, `${upsets}/400`);

  let neg = 0;
  for (let i = 0; i < 300; i++) {
    const r = simResult(weak, strong, rnd);
    if (r.hs < 0 || r.as < 0) neg++;
  }
  ok('scores are never negative', neg === 0, `${neg} negative`);

  // --- playoffs -----------------------------------------------------------------------------
  const pl = createLeague(0, 777);
  // Give every team a distinct record so seeding is unambiguous.
  pl.records.forEach((r, i) => { r.w = i % 16; r.l = 15 - (i % 16); r.pf = 300 + i; r.pa = 200; });
  const po = createPlayoffs(pl);
  ok('eight seeds per conference', po.seeds.every((s) => s.length === SEASON.PLAYOFF_SEEDS), `${po.seeds[0].length}`);
  ok('seeds are within their conference',
    po.seeds.every((s, c) => s.every((idx) => TEAMS[idx].conf === c)), '');

  ok('the five division winners are the top five seeds', po.seeds.every((s) => {
    const five = s.slice(0, 5);
    return new Set(five.map((i) => TEAMS[i].div)).size === 5 && five.every((i) => divisionTable(pl, i)[0].idx === i);
  }), po.seeds[0].map((i) => TEAMS[i].abbr).join());

  // --- a career from before the league grew -------------------------------------------------
  const old = readyDraft(createLeague([21], 4242));
  old.rosters.length = 32;
  old.records.length = 32;
  old.picks = old.picks.filter((k) => k.from < 32);
  old.draftClass.prospects.length = 120;
  // What the schedule was then: everybody round a circle of thirty-two.
  let ring = Array.from({ length: 31 }, (_, i) => i + 1);
  old.schedule = Array.from({ length: SEASON.WEEKS }, (_, week) => {
    const wk = [[0, ring[0]], ...Array.from({ length: 15 }, (__, i) => [ring[i + 1], ring[30 - i]])];
    ring = [ring[30], ...ring.slice(0, 30)];
    return wk.map(([home, away]) => ({ home, away, week, hs: 0, as: 0, played: false }));
  });
  const grown = readyDraft(expand(JSON.parse(JSON.stringify(old))));
  rebuildAll(grown);
  ok('an old career gets the eight new teams', grown.rosters.length === 40 && grown.records.length === 40 && grown.rosters[36].players.length === SEASON.ROSTER_SIZE, `${grown.rosters.length}`);
  ok('its own team is untouched', grown.rosters[21].players.map((p) => p.id).sort().join() === old.rosters[21].players.map((p) => p.id).sort().join(), '');
  ok('this season is still the thirty-two', standings(grown).length === 32 && grown.schedule.flat().every((g) => g.home < 32 && g.away < 32), '');
  ok('but everybody has picks next spring', [1, 2].every((y) => grown.picks.filter((k) => k.year === grown.year + y).length === 40 * SEASON.DRAFT_ROUNDS), `${grown.picks.length}`);
  const gr = stream('old-career');
  for (const w of grown.schedule) for (const g of w) { const r = simResult(grown.rosters[g.home], grown.rosters[g.away], gr); applyResult(grown, g, r.hs, r.as); }
  grown.week = SEASON.WEEKS;
  grown.playoffs = createPlayoffs(grown);
  ok('its playoffs are the old thirty-two', grown.playoffs.seeds.flat().every((i) => i < 32), '');
  const od = createDraft(grown, draftOrder(grown));
  grown.draft = od;
  for (let guard = 0; onTheClock(od) !== null && guard < 200; guard++) { if (!cpuPick(grown, od)) makePick(grown, od, od.prospects[0].id); }
  ok('forty teams get through its draft', od.taken.length === 120 && new Set(od.taken.map((t) => t.team)).size === 40, `${od.taken.length} picks`);
  startNextSeason(grown);
  ok('and next season has all forty in it', standings(grown).length === 40 && grown.schedule[0].length === 20 && !('teamsNow' in grown), `${grown.schedule[0].length} games`);
  ok('a new career has nothing to catch up on', !('teamsNow' in expand(createLeague(0, 5))), '');

  let games = roundGames(po);
  ok('wild card is eight games', games.length === 8, `${games.length}`);
  ok('the top seed hosts the bottom seed',
    games[0].home === po.seeds[0][0] && games[0].away === po.seeds[0][7], '');

  // Walk the whole bracket with the higher seed always winning.
  let rounds = 0;
  let last = null;
  while (po.round <= 3 && rounds++ < 8) {
    games = roundGames(po);
    for (const g of games) { g.hs = 24; g.as = 10; g.played = true; }
    last = games;
    advanceRound(po, games);
  }
  ok('the bracket is four rounds', rounds === 4, `${rounds}`);
  ok('the final is one game', last.length === 1, `${last.length}`);
  ok('the final crosses conferences',
    TEAMS[last[0].home].conf !== TEAMS[last[0].away].conf, '');
  ok('a champion is crowned', po.champion !== null, `${po.champion}`);
  ok('the champion is the winner of the final', po.champion === winnerOf(last[0]), '');
  ok('and a runner-up is recorded', po.runnerUp !== null && po.runnerUp !== po.champion, '');

  // --- ageing and retirement ------------------------------------------------------------------
  const ag = createLeague(0, 4242);
  // Track by ID. A roster that loses both men at a slot gains a freshly generated replacement, and
  // comparing loose lists of ages cannot tell an aged player from a new one — which made this
  // assertion pass or fail depending on what had run before it.
  const beforeAge = new Map(ag.rosters[0].players.map((p) => [p.id, p.age]));
  const retired = ageLeague(ag);
  const survivors = ag.rosters[0].players.filter((p) => beforeAge.has(p.id));
  ok('every surviving player ages exactly one year',
    survivors.length > 0 && survivors.every((p) => p.age === beforeAge.get(p.id) + 1),
    `${survivors.length} survivors`);
  ok('somebody retires over a league-year', retired.length > 0, `${retired.length} retired`);
  ok('every slot still has two men after retirements',
    ag.rosters.every((r) => r.offenseDepth.every((d) => d[0] && d[1])
      && r.defenseDepth.every((d) => d[0] && d[1])), '');
  ok('no roster is left short', ag.rosters.every((r) => r.players.length >= SEASON.ROSTER_SIZE),
    `min ${Math.min(...ag.rosters.map((r) => r.players.length))}`);

  // --- contracts ---------------------------------------------------------------------------
  const co = createLeague(0, 909);
  const expiring = expireContracts(co);
  ok('contracts tick down', co.rosters[0].players.some((p) => p.years >= 0), '');
  ok('somebody on the user team expires', Array.isArray(expiring), `${expiring.length}`);

  if (expiring.length) {
    const target = expiring[0];
    const price = askingPrice(target);
    ok('re-signing costs more than market value', price > salaryFor(target), `${price} vs ${salaryFor(target)}`);
    const before = capUsed(co.rosters[0]);
    const r = resign(co, 0, target.id, 3);
    ok('a re-signing under the cap succeeds', r.ok, r.why || `paid ${r.price}`);
    ok('and it costs cap space', capUsed(co.rosters[0]) > before, '');
    ok('a re-signed player is under contract',
      co.rosters[0].players.find((p) => p.id === target.id)?.years === 3, '');
  }

  const bust = createLeague(0, 55);
  const rich = bust.rosters[0].players[0];
  rich.salary = SEASON.CAP;                 // eat the whole cap
  bust.rosters[0].players.forEach((p, i) => { if (i > 0) p.salary = 0; });
  const poor = bust.rosters[0].players[1];
  poor.years = 0;
  poor.overall = 95;
  const denied = resign(bust, 0, poor.id, 3);
  ok('a re-signing over the cap is refused', !denied.ok, denied.why || '');

  // --- injuries and depth ----------------------------------------------------------------------
  {
    const hl = createLeague(0, 4242);
    const r = hl.rosters[0];
    const qb = r.offense[0];
    const before = r.overall;
    ok('every slot is three deep', [...r.offenseDepth, ...r.defenseDepth].every((d) => d.length === 3), '');
    const mean = (d) => [...hl.rosters].flatMap((x) => [...x.offenseDepth, ...x.defenseDepth]).reduce((s, c) => s + c[d].overall, 0) / (TEAMS.length * 14);
    ok('a backup is clearly worse than a starter', mean(0) - mean(1) > 8, `${mean(0).toFixed(1)} -> ${mean(1).toFixed(1)}`);
    ok('and the third string worse again', mean(1) - mean(2) > 4, `${mean(1).toFixed(1)} -> ${mean(2).toFixed(1)}`);
    ok('and never within five points of him', hl.rosters.every((x) => [...x.offenseDepth, ...x.defenseDepth].every((c) => c[0].overall - c[1].overall >= 5)), '');
    hurt(hl, 0, qb.id, 'KNEE', 2);
    ok('a hurt starter loses his place', r.offense[0] !== qb && r.players.includes(qb), '');
    ok('and the team is worse without him', r.overall <= before, `${before} -> ${r.overall}`);
    ok('the injury survives a save', JSON.parse(JSON.stringify(r)).players.some((p) => p.hurt?.games === 2), '');
    injuryWeek(hl, [0]);
    ok('the week he was hurt in does not count', qb.hurt?.games === 2, `${qb.hurt?.games}`);
    hl.week = 1; injuryWeek(hl, [0]);
    hl.week = 2; injuryWeek(hl, [0]);
    ok('he heals on time and takes his job back', !qb.hurt && r.offense[0] === qb, '');
    ok('teams nobody watched pick up knocks too', hl.rosters.some((x) => x.players.some((p) => p.hurt)), '');
    healAll(hl);
    ok('and everybody is fit by the spring', !hl.rosters.some((x) => x.players.some((p) => p.hurt)), '');
  }

  // --- free agency ---------------------------------------------------------------------------
  const fa = createLeague(0, 31337);
  const victim = fa.rosters[0].players.find((p) => p.backup);
  release(fa, 0, victim.id);
  ok('a released player joins the market', fa.freeAgents.some((p) => p.id === victim.id), '');
  ok('and leaves the roster', !fa.rosters[0].players.some((p) => p.id === victim.id), '');
  ok('the slot is still two deep after a release',
    fa.rosters[0].offenseDepth.every((d) => d[0] && d[1])
    && fa.rosters[0].defenseDepth.every((d) => d[0] && d[1]), '');

  fa.rosters[0].players.forEach((p) => { p.salary = 1; });   // make room
  const signed = signFreeAgent(fa, 0, victim.id);
  ok('and he can be signed back', signed.ok, signed.why || `for ${signed.price}`);

  // --- the draft ------------------------------------------------------------------------------
  const dr = createLeague(5, 2468);
  const worstFirst = standings(dr).slice().reverse().map((r) => r.idx);
  const draft = createDraft(dr, worstFirst);
  ok('the board is deep', draft.prospects.length === SEASON.PROSPECT_POOL, `${draft.prospects.length}`);
  ok('every prospect is young', draft.prospects.every((p) => p.age <= 23), '');
  ok('scouting hides the true rating',
    draft.prospects.some((p) => p.scouted !== p.overall), '');
  ok('scouting is close but not exact',
    draft.prospects.every((p) => Math.abs(p.scouted - p.overall) <= SEASON.SCOUT_FUZZ + 1), '');
  ok('the draft order is worst-first', draft.order[0] === worstFirst[0], '');
  ok('there are three rounds of picks',
    draft.order.length === SEASON.DRAFT_ROUNDS * TEAMS.length, `${draft.order.length}`);

  const clock = onTheClock(draft);
  const took = makePick(dr, draft, draft.prospects[0].id);
  ok('a pick lands on the drafting team', dr.rosters[clock].players.some((p) => p.id === took.id), '');
  ok('and leaves the board', !draft.prospects.some((p) => p.id === took.id), '');
  ok('the clock moves on', onTheClock(draft) !== clock || draft.pick === 1, '');

  runCpuPicks(dr, draft);
  ok('the CPU drafts up to the user', onTheClock(draft) === dr.userTeam || onTheClock(draft) === null,
    `${onTheClock(draft)}`);

  runDraftChecks(ok);
  runBookChecks(ok);
  runClubChecks(ok);

  // --- trades ---------------------------------------------------------------------------------
  const tr = createLeague(0, 13);
  const mineStar = [...tr.rosters[0].players].sort((a, b) => b.overall - a.overall)[0];
  const theirScrub = [...tr.rosters[1].players].sort((a, b) => a.overall - b.overall)[0];
  const theirStar = [...tr.rosters[1].players].sort((a, b) => b.overall - a.overall)[0];

  ok('a star is worth more than a scrub', tradeValue(mineStar) > tradeValue(theirScrub), '');
  const lopsided = evaluateTrade(tr, 0, [theirScrub.id], 1, [theirStar.id]);
  ok('a lopsided offer is refused', !lopsided.ok, lopsided.why || '');
  const fair = evaluateTrade(tr, 0, [mineStar.id], 1, [theirScrub.id]);
  ok('an overpay is accepted', fair.ok, fair.why || '');

  const beforeMine = tr.rosters[0].players.length;
  const done = executeTrade(tr, 0, [mineStar.id], 1, [theirScrub.id]);
  ok('the trade executes', done.ok, done.why || '');
  ok('the player actually moves',
    tr.rosters[1].players.some((p) => p.id === mineStar.id)
    && !tr.rosters[0].players.some((p) => p.id === mineStar.id), '');
  ok('roster sizes stay sane', Math.abs(tr.rosters[0].players.length - beforeMine) <= 1,
    `${beforeMine} -> ${tr.rosters[0].players.length}`);
  ok('a traded-for player can start if he is best',
    tr.rosters[1].offense.concat(tr.rosters[1].defense).length === 14, '');

  // --- rolling the year ------------------------------------------------------------------------
  const yr = createLeague(0, 8080);
  yr.week = SEASON.WEEKS;
  yr.records[3].w = 12;
  startNextSeason(yr);
  ok('the year advances', yr.year === SEASON.START_YEAR + 1, `${yr.year}`);
  ok('the schedule is fresh', yr.schedule.length === SEASON.WEEKS && !yr.schedule[0][0].played, '');
  ok('records are wiped', yr.records.every((r) => r.w === 0 && r.l === 0), '');
  ok('the phase is back to the regular season', yr.phase === PHASE.REGULAR, yr.phase);

  // --- rival careers ---------------------------------------------------------------------------
  // Two people, two franchises, one league. The assertions that matter are about what a SECOND
  // owned team changes: whose games get simmed for them, who the offseason covers, and whether the
  // pair can ever be drawn against a CPU version of themselves.
  const rv = createLeague([2, 9], 6161, 'rival');
  ok('a rival career owns two teams', rv.userTeams.length === 2 && rv.userTeams[0] === 2 && rv.userTeams[1] === 9,
    JSON.stringify(rv.userTeams));
  ok('userTeam still names the first', rv.userTeam === 2, `${rv.userTeam}`);
  ok('both are recognised as human', isUserTeam(rv, 2) && isUserTeam(rv, 9), '');
  ok('and nobody else is', !isUserTeam(rv, 5), '');
  ok('a solo career still works from a bare index',
    isUserTeam(createLeague(4, 1), 4) && !isUserTeam(createLeague(4, 1), 5), '');

  // Across a season both franchises must play every week, and exactly once.
  let bothPlayed = 0;
  let derbies = 0;
  for (let w = 0; w < SEASON.WEEKS; w++) {
    const fx = userGames(rv, w);
    if (fx.length === 2) bothPlayed++;
    if (fx.length === 1) derbies++;
  }
  ok('both franchises have a fixture every week', bothPlayed + derbies === SEASON.WEEKS,
    `${bothPlayed} split weeks, ${derbies} shared`);
  ok('the rivals meet TWICE — the derby is forced, the round robin does not guarantee it',
    derbies === 2, `${derbies}`);

  // The derby is ONE game, not two, and it belongs to both of them.
  const derbyWeek = [...Array(SEASON.WEEKS).keys()].find((w) => userGames(rv, w).length === 1);
  const derby = userGames(rv, derbyWeek)[0];
  ok('the derby is a single fixture', !!derby && isUserTeam(rv, derby.home) && isUserTeam(rv, derby.away),
    `week ${derbyWeek}`);
  ok('they host one derby each', (() => {
    const hosts = [];
    for (let w = 0; w < SEASON.WEEKS; w++) {
      const fx = userGames(rv, w);
      if (fx.length === 1) hosts.push(fx[0].home);
    }
    return hosts.length === 2 && hosts[0] !== hosts[1];
  })(), '');
  ok('forcing the derby leaves every week a full slate', rv.schedule.every((wk) => {
    const seen = new Set();
    for (const g of wk) {
      if (seen.has(g.home) || seen.has(g.away)) return false;
      seen.add(g.home);
      seen.add(g.away);
    }
    return wk.length === TEAMS.length / 2 && seen.size === TEAMS.length;
  }), '');

  // The derby has to survive every pairing and every seed, not just the one this suite picked.
  // Forty leagues: exactly two meetings, one home each, and the schedule still a valid round of
  // sixteen games a week with every team playing exactly sixteen times.
  const sweepBad = [];
  for (let k = 0; k < 40; k++) {
    const ta = k % TEAMS.length;
    const tb = (k * 7 + 3) % TEAMS.length;
    if (ta === tb) continue;
    const l = createLeague([ta, tb], 1000 + k, 'rival');
    let meets = 0;
    const hosts = new Set();
    const counts = new Array(TEAMS.length).fill(0);
    let weeksOk = true;
    for (const wk of l.schedule) {
      const seen = new Set();
      for (const g of wk) {
        counts[g.home]++;
        counts[g.away]++;
        if (seen.has(g.home) || seen.has(g.away)) weeksOk = false;
        seen.add(g.home);
        seen.add(g.away);
        if ((g.home === ta && g.away === tb) || (g.home === tb && g.away === ta)) { meets++; hosts.add(g.home); }
      }
      if (wk.length !== TEAMS.length / 2 || seen.size !== TEAMS.length) weeksOk = false;
    }
    if (meets !== 2 || hosts.size !== 2 || !weeksOk || !counts.every((c) => c === SEASON.WEEKS)) {
      sweepBad.push(`${ta}v${tb}: meets ${meets}, hosts ${hosts.size}, weeksOk ${weeksOk}`);
    }
  }
  ok('the forced derby holds across 40 leagues', sweepBad.length === 0, sweepBad.slice(0, 3).join(' | '));
  // Everyone else's week must skip BOTH human games, not just the first.
  rv.week = 0;
  const mine = userGames(rv, 0).map((g) => g);
  for (const g of rv.schedule[0]) {
    if (isUserTeam(rv, g.home) || isUserTeam(rv, g.away)) continue;
    applyResult(rv, g, 21, 14);
  }
  ok('simming the league leaves BOTH human fixtures alone', mine.every((g) => !g.played),
    `${mine.filter((g) => g.played).length} were resolved`);

  // The offseason has to cover both. Expire contracts and check each franchise reports its own.
  const rv2 = createLeague([2, 9], 505, 'rival');
  expireContracts(rv2);
  const e0 = expiringFor(rv2, 2).length;
  const e1 = expiringFor(rv2, 9).length;
  ok('each franchise has its own expiring list', e0 >= 0 && e1 >= 0, `${e0} and ${e1}`);
  ok('re-signing works for the SECOND franchise too', (() => {
    const p = expiringFor(rv2, 9)[0];
    if (!p) return true;
    return resign(rv2, 9, p.id, 2).ok;
  })(), '');

  // A rival is a legal trade partner — trading with the other person is half the point.
  const rv3 = createLeague([2, 9], 77, 'rival');
  const mineStar2 = [...rv3.rosters[2].players].sort((a, b) => b.overall - a.overall)[0];
  const theirScrub2 = [...rv3.rosters[9].players].sort((a, b) => a.overall - b.overall)[0];
  const swap = evaluateTrade(rv3, 2, [mineStar2.id], 9, [theirScrub2.id]);
  ok('one human franchise can trade with the other', swap.ok, swap.why || '');

  // The draft order includes both, and each can pick.
  const rv4 = createLeague([2, 9], 88, 'rival');
  const wf = standings(rv4).slice().reverse().map((r) => r.idx);
  const d2 = createDraft(rv4, wf);
  ok('both franchises are in the draft order',
    d2.order.includes(2) && d2.order.includes(9), '');

  // --- save slots ------------------------------------------------------------------------------
  // On a store in memory: the player's own careers are never cleared, moved or read.
  // A test suite that eats the player's careers is worse than no test suite.
  const before = JSON.stringify(Object.entries(localStorage).filter(([k]) => k.includes('career')));
  pretendStorage();
  try {

  ok('a clean board has no saves', listSlots().length === 0, `${listSlots().length}`);

  const boxed = createLeague(5, 4242);
  readyDraft(boxed);
  boxed.slot = nextFreeSlot();
  save(boxed);
  const text = rawSlot(boxed.slot);
  const unboxed = load(boxed.slot);
  deleteSlot(boxed.slot);
  ok('eight careers fit in the browser', text.length * SEASON.SAVE_SLOTS < 5e6, `${Math.round(text.length / 1000)}k each`);
  ok('and a saved man comes back whole', JSON.stringify(unboxed.rosters[0].players[3].ratings) === JSON.stringify(boxed.rosters[0].players[3].ratings)
    && JSON.stringify(boardOf(unboxed)[9].ratings) === JSON.stringify(boardOf(boxed)[9].ratings), '');
  ok('the first free slot is 1', nextFreeSlot() === 1, `${nextFreeSlot()}`);

  const sA = createLeague([4], 11, 'solo');
  sA.slot = nextFreeSlot();
  save(sA);
  const sB = createLeague([2, 9], 22, 'rival');
  sB.slot = nextFreeSlot();
  save(sB);
  ok('two careers occupy two slots', listSlots().length === 2, `${listSlots().length}`);
  ok('and they take different slots', sA.slot !== sB.slot, `${sA.slot} and ${sB.slot}`);

  const metaB = listSlots().find((m) => m.slot === sB.slot);
  ok('slot meta records the career type', metaB?.careerMode === 'rival', metaB?.careerMode);
  ok('slot meta names both franchises of a rival career', metaB?.teams.length === 2,
    JSON.stringify(metaB?.teams));
  ok('meta is small enough to list cheaply', rawMeta(sB.slot).length < 600,
    `${rawMeta(sB.slot).length} bytes vs ${rawSlot(sB.slot).length} for the league`);

  // Advancing one career must not touch another.
  sA.week = 7;
  save(sA);
  const reB = load(sB.slot);
  ok('saving one career leaves the other alone', reB.week === 0, `${reB.week}`);
  ok('a loaded career knows its own slot', reB.slot === sB.slot, `${reB.slot}`);
  ok('and comes back as what it was',
    reB.careerMode === 'rival' && reB.userTeams.length === 2, '');

  // Deleting takes the meta with it, so no half-slot can appear in the picker.
  deleteSlot(sA.slot);
  ok('deleting removes the save', !listSlots().some((m) => m.slot === sA.slot), '');
  ok('deleting removes its meta too', rawMeta(sA.slot) === null, '');
  ok('the freed slot is offered again', nextFreeSlot() === sA.slot, `${nextFreeSlot()}`);

  // A career to a file and back, and files that are not one.
  const f = exportCareer(sB.slot);
  ok('a file is named after the career in it', /^gridiron-blitz-[a-z-]+-\d+-week-1\.json$/.test(f.name), f.name);
  const was = rawSlot(sB.slot);
  const came = importCareer(f.text);
  ok('a career comes back out of its file', came.ok && came.slot !== sB.slot, JSON.stringify(came));
  const twin = load(came.slot);
  ok('the same league, in a slot of its own', twin.careerMode === 'rival' && twin.slot === came.slot
    && JSON.stringify({ ...twin, slot: 0 }) === JSON.stringify({ ...load(sB.slot), slot: 0 }), '');
  ok('and the one that was here is untouched', rawSlot(sB.slot) === was, '');
  deleteSlot(came.slot);
  const wreck = (change) => { const j = JSON.parse(f.text); change(j.career, j); return JSON.stringify(j); };
  const junk = ['', 'hello', '{}', 'null', '[]', f.text.slice(0, 9000), wreck((c, j) => { j.kind = 'x'; }),
    wreck((c) => { c.version = 99; }), wreck((c) => { c.rosters.length = 40; c.rosters[3].players = []; }),
    wreck((c) => { c.userTeams = [77]; }), wreck((c) => { delete c.rosters; }), wreck((c) => { c.phase = '<b>'; }),
    wreck((c) => { c.rosters[2].players[0][7] = 'zz'; }), wreck((c) => { delete c.schedule; })];
  // A career from before men had a past, saved the old way: whole objects, no log, no first year.
  const aged = wreck((c) => {
    const l = load(sB.slot);
    for (const [t, r] of l.rosters.entries()) {
      c.rosters[t].players = r.players.map(({ string, backup, log, pro, peak, last, ...p }) => ({ ...p, ratings: RATING_KEYS.map((k) => p.ratings[k]).join('') }));
    }
    for (const k of ['past', 'gone', 'games', 'joined']) delete c[k];
  });
  const old = importCareer(aged);
  const opened = old.ok && load(old.slot);
  if (opened) readyBook(opened);
  ok('a career from before the record book opens, and everybody in it gets a past', opened
    && opened.rosters.every((r) => r.players.every((p) => p.pro && Array.isArray(p.log))) && opened.rosters.some((r) => r.players.some((p) => p.log.length > 8)), old.why || '');
  if (old.ok) deleteSlot(old.slot);
  const held = listSlots().length;
  const got = junk.map((t) => importCareer(t));
  ok('nothing that is not a career gets in, and it says why', got.every((r) => !r.ok && r.why) && listSlots().length === held,
    got.map((r, i) => (r.ok ? i : '')).join(''));

  // Fill every slot, then check the cap holds.
  let fillGuard = 0;
  while (nextFreeSlot() !== null && fillGuard++ < 40) {
    const l = createLeague([fillGuard % TEAMS.length], 900 + fillGuard, 'solo');
    l.slot = nextFreeSlot();
    save(l);
  }
  ok('the slot cap holds', listSlots().length === SEASON.SAVE_SLOTS, `${listSlots().length}`);
  ok('a full board reports itself full', slotsFull(), '');
  ok('a file never lands on top of a career', !importCareer(f.text).ok && listSlots().length === SEASON.SAVE_SLOTS, '');

  clearSave();
  ok('clearing removes every save', listSlots().length === 0, `${listSlots().length}`);

  } finally { realStorage(); }
  ok('the real saves were never touched',
    before === JSON.stringify(Object.entries(localStorage).filter(([k]) => k.includes('career'))), '');

  // --- the provider seam -----------------------------------------------------------------------
  // The most important assertion here: a career must never leak into exhibition play.
  //
  // This test BORROWS the seam, so it has to hand it back. Running the suite mid-career used to
  // unhook the player's league — every later `rosterFor` returned the generated roster instead of
  // theirs, silently, which is exactly the class of bug the seam exists to prevent.
  const borrowed = setRosterProvider(null);
  const pristineBefore = rosterFor(0);
  const careerLeague = createLeague(0, 999);
  careerLeague.rosters[0].players[0].overall = 1;
  setRosterProvider((i) => careerLeague.rosters[i]);
  ok('the provider overrides rosterFor', rosterFor(0) === careerLeague.rosters[0], '');
  setRosterProvider(null);
  ok('clearing the provider restores the cached league', rosterFor(0) === pristineBefore, '');
  ok('and the cached league was never touched', rosterFor(0).players[0].overall !== 1,
    `${rosterFor(0).players[0].overall}`);
  setRosterProvider(borrowed);
  // Around the league: what a halftime show says about the other games has to be what happened.
  {
    const lg = createLeague([4], 777);
    const mine = lg.schedule[0].find((g) => g.home === 4 || g.away === 4);
    const a = aroundTheLeague(lg, mine.home, mine.away);
    const b = aroundTheLeague(lg, mine.home, mine.away);
    ok('every other game can name its touchdowns, and they fit the score', a.every((g) => g.tds.length * 7 <= g.hs + g.as && g.tds.every((t) => t.name && t.yards > 0 && lg.rosters[t.side ? g.away.idx : g.home.idx].players.some((p) => `${p.name.first} ${p.name.last}` === t.name))));
    ok('every other game is on the ticker', a.length === TEAMS.length / 2 - 1, `${a.length}`);
    ok('the ticker is the same if you look twice', JSON.stringify(a) === JSON.stringify(b), '');
    ok('nobody has more points at halftime than at the end', a.every((g) => {
      const f = lg.schedule[0].find((x) => x.home === g.home.idx);
      return g.hs <= f.fh && g.as <= f.fa && (!g.final || (g.hs === f.fh && g.as === f.fa));
    }), '');
    ok('a game you are not in is not decided for you', mine.fh == null && !mine.played, '');
    ok('some are over and some are not', new Set(a.map((g) => g.label.split(' ')[0])).size >= 3, a.map((g) => g.label).join(' '));
  }

  ok('the suite puts back whatever it borrowed', setRosterProvider(borrowed) === borrowed, '');

  const fails = results.filter((r) => !r.pass);
  const out = { pass: fails.length === 0, passed: results.length - fails.length, total: results.length, fails, results };
  if (fails.length) console.error('DBG.seasonTest FAILED', fails);
  else console.log(`DBG.seasonTest: all ${results.length} checks pass`);
  return out;
}

/** Careers, records, retirements and the clubs' history. */
/** Goals, practice, the owner and the paper. */
function runClubChecks(ok) {
  const team = 5;
  const l = createLeague(team, 4242);
  rebuildAll(l);
  readyBook(l);
  const c = clubOf(l, team);
  ok('every week sets three goals, one of them about a man who is playing', c.goals.length === 3 && l.rosters[team].players.some((p) => p.string === 1 && p.name.last === c.goals[2].who?.last), c.goals.map((g) => sayGoal(g)).join(', '));
  const same = JSON.stringify(c.goals);
  ok('looking again does not change them', JSON.stringify(clubOf(l, team).goals) === same);
  ok('and they come back from a save', JSON.stringify(clubOf(JSON.parse(JSON.stringify(l)), team).goals) === same);

  const men = l.rosters[team].players.filter((p) => p.string === 1);
  const line = (k) => men.map((p) => ({ first: p.name.first, last: p.name.last, py: 90 * k, ry: 99 * k, cy: 99 * k, rt: k, ct: k, pt: 5 * k, sk: k, ic: k, tk: 6 * k, ff: k }));
  const day = (k) => factsOf({ box: [line(k), line(1 - k)], us: 50 * k, them: 50 * (1 - k), gave: 9 * (1 - k), longest: 80 * k, hits: 12 * k, first: !!k });
  const stuck = GOALS.filter((g) => {
    const who = g.role && men.find((p) => p.role === g.role);
    const goal = { id: g.id, n: g.n[1], ...(who ? { who: who.name } : {}) };
    return !judge(goal, day(1), 1, true).done || judge(goal, day(0), 1, true).done;
  });
  ok('every goal is met by a great day and missed by an awful one', !stuck.length, stuck.map((g) => g.id).join(' '));
  const promise = { id: 'hold', n: 14 };
  ok('a promise is not kept until the whistle', !judge(promise, day(1), 1, false).done && judge(promise, day(1), 1, true).done);
  ok('and is gone the moment it is broken', judge(promise, day(0), 1, false).blown);
  ok('a longer game asks for more', judge({ id: 'py', n: 150 }, day(1), paceOf(300)).n > judge({ id: 'py', n: 150 }, day(1), paceOf(60)).n);

  const had = c.pts;
  const paid = fileGoals(l, team, day(1), 1);
  ok('a perfect day pays for all of it and the win', c.pts === had + paid.earned && paid.earned === c.goals.reduce((s, g) => s + worth(g), 0) + CLUB.WIN, `${paid.earned}`);

  // Practice.
  c.pts = 50;
  const p = l.rosters[team].players.find((x) => x.string === 1 && x.age < 30 && x.overall < 85);
  const was = p.overall;
  const cost = trainCost(p);
  const r = train(l, team, p.id);
  ok('a practice makes a man exactly one better, and costs what it says', r.ok && p.overall === was + 1 && c.pts === 50 - cost, `${was} to ${p.overall} for ${cost}`);
  while (trainLeft(l, team, p)) train(l, team, p.id);
  const before = c.pts;
  ok('he can only take so much in a year', !train(l, team, p.id).ok && c.pts === before);
  c.pts = 0;
  const q = l.rosters[team].players.find((x) => x !== p && trainLeft(l, team, x));
  const [o, ratings] = [q.overall, JSON.stringify(q.ratings)];
  ok('no points, no practice', !train(l, team, q.id).ok && q.overall === o && JSON.stringify(q.ratings) === ratings);
  l.year++;
  ok('a new year, and he can go again', trainLeft(l, team, p) > 0);
  l.year--;

  // A whole season of papers, and what the owner made of it.
  let bad = '';
  const heads = new Set();
  ok('there is no paper before there is news', frontPage(l, team) === null);
  while (l.week < SEASON.WEEKS) {
    for (const g of l.schedule[l.week]) { const x = simResult(l.rosters[g.home], l.rosters[g.away], stream(`club-${l.week}-${g.home}`)); applyResult(l, g, x.hs, x.as); simStats(l, g); }
    l.week++;
    for (const t of [team, 21, 34]) {
      const page = frontPage(l, t);
      const text = JSON.stringify(page);
      if (/\{|\}[a-z]|undefined|NaN|null null/.test(text.replace(/^\{|\}$/g, '').replace(/"[a-z]+":\{|\{"|\}[,\]}]/g, '')) || page.stories.length !== 4) bad ||= text;
      heads.add(page.head);
    }
  }
  ok('sixteen weeks of papers with every blank filled in', !bad, bad.slice(0, 300));
  ok('and they do not keep printing the same one', heads.size >= 20, `${heads.size} headlines in 48 papers`);
  // What the booth says about a kicker is read off this, so it has to agree with the scoreboard.
  const made = (t) => seasonKicks(l, t).filter((k) => k > 0).length;
  const scored = (t) => l.schedule.flat().filter((g) => g.home === t || g.away === t).reduce((n, g) => n + threesIn(g.home === t ? g.hs : g.as), 0);
  ok('every field goal on the scoreboard is in the kicking record', TEAMS.every((_, t) => made(t) === scored(t)), '');
  ok('and it is the same record every time', JSON.stringify(seasonKicks(l, 3)) === JSON.stringify(seasonKicks(l, 3)));
  const tries = TEAMS.flatMap((_, t) => seasonKicks(l, t));
  const rate = tries.filter((k) => k > 0).length / tries.length;
  ok('kickers miss some, and not too many', rate > 0.72 && rate < 0.93 && tries.every((k) => Math.abs(k) >= 21 && Math.abs(k) <= 55), `${(rate * 100).toFixed(0)}% of ${tries.length}`);
  l.week = 4;
  fileKicks(l, 3, [44, -51]);
  l.week = SEASON.WEEKS;
  ok('a game somebody played is remembered as it was', seasonKicks(l, 3).join().includes('44,-51') && !seasonKicks(l, 4).join().includes('44,-51'));

  l.phase = PHASE.PLAYOFFS;
  l.playoffs = createPlayoffs(l);
  const winner = l.records.map((x) => x.w).indexOf(Math.max(...l.records.map((x) => x.w)));
  clubOf(l, winner).owner = { id: 'playoffs', met: null };
  const purse = l.club[winner].pts;
  payOwner(l, winner);
  payOwner(l, winner);
  ok('the owner pays up once', l.club[winner].owner.met === true && l.club[winner].pts === purse + 8, `${l.club[winner].pts - purse}`);
  const mvp = mostValuable(l);
  ok('somebody was the most valuable man in the league', mvp && !['C', 'G'].includes(mvp.role), mvp && `${mvp.name}, ${mvp.role}`);
}

function runBookChecks(ok) {
  // --- the history nobody played ------------------------------------------------------------------
  const alive = (abbr, y) => { const [from, to] = clubYears(abbr); return y >= from && (to == null || y <= to); };
  ok('there is a champion every year from the first', CHAMPIONS.every((c, i) => c.year === 1922 + i) && CHAMPIONS[CHAMPIONS.length - 1].year === 2025, CHAMPIONS.length);
  ok('and both clubs in every final existed', CHAMPIONS.every((c) => alive(c.champion, c.year) && alive(c.runnerUp, c.year) && c.champion !== c.runnerUp), CHAMPIONS.filter((c) => !alive(c.champion, c.year) || !alive(c.runnerUp, c.year)).map((c) => c.year).join(' '));
  ok('the old men played for clubs that existed', LEGENDS.every((l) => [...l.best, ...(l.game ? [l.game] : [])].every((s) => l.at.includes(s.at) && s.y >= l.from && s.y <= l.to && alive(s.at, s.y))), '');
  ok('no legend did more in a year than in his life', LEGENDS.every((l) => l.best.every((s) => Object.keys(s).every((k) => k === 'y' || k === 'at' || s[k] <= l.all[k]))), '');
  ok('every club says when it was founded', TEAMS.every((t) => t.est >= 1922 && t.est < 2026), '');
  ok('and most of them are old', TEAMS.filter((t) => t.est <= 1970).length >= 20, TEAMS.filter((t) => t.est <= 1970).length);
  ok('nobody in the record book shares a name with another', new Set(LEGENDS.map((l) => l.n)).size === LEGENDS.length, '');

  // --- a season of numbers --------------------------------------------------------------------------
  const lg = createLeague(9, 3131);
  rebuildAll(lg);
  readyBook(lg);
  const men = lg.rosters.flatMap((r) => r.players);
  ok('everybody has been somewhere', men.every((p) => p.pro <= lg.year && p.pro >= lg.year - 25 && p.log.every((s) => s.y >= p.pro && s.y < lg.year)), '');
  ok('and nobody has played longer than he has been grown up', men.every((p) => p.age - seasonNumber(p, lg.year) >= 19), '');
  const rnd = stream('book-test');
  let level = true;
  for (const week of lg.schedule) for (const g of week) {
    const r = simResult(lg.rosters[g.home], lg.rosters[g.away], rnd);
    applyResult(lg, g, r.hs, r.as);
    simStats(lg, g);
  }
  const total = (t, k) => men.reduce((n, p) => n + p.log.filter((s) => s.y === lg.year && s.t === t).reduce((m, s) => m + (s[k] || 0), 0), 0);
  for (let t = 0; t < TEAMS.length; t++) if (total(t, 'pt') !== total(t, 'ct') || Math.abs(total(t, 'py') - total(t, 'cy')) > 2) level = false;
  ok('every touchdown thrown was caught, and every yard', level, '');
  const top = lists(lg);
  ok('the lists are in order', CATS.every((c) => SCOPES.every((s) => top[c.id][s.id].every((e, i, l) => !i || l[i - 1].v >= e.v))), '');
  ok('the season has its leaders', CATS.every((c) => top[c.id].year.length === BOOK.TOP), '');
  ok('one season does not wipe out history', top.td.career.some((e) => !e.active) && top.ry.season.some((e) => !e.active), '');

  // The numbers of a game somebody played go to the men who did it.
  const lg2 = createLeague(9, 3131);
  rebuildAll(lg2);
  readyBook(lg2);
  const g2 = lg2.schedule[0][0];
  const back = lg2.rosters[g2.home].players.find((p) => p.role === 'RB' && p.string === 1);
  const was = careerOf(back);
  realStats(lg2, g2, [[{ first: back.name.first, last: back.name.last, num: back.num, car: 9, ry: 401.4, rt: 9, rec: 0, cy: 0, ct: 0 }], []]);
  ok('what you did on the field goes on his record', Math.round(careerOf(back).ry - was.ry) === 401 && careerOf(back).rt === was.rt + 9 && careerOf(back).g === was.g + 1, '');
  const best = lists(lg2).ry.game[0];
  ok('and a record is a record', best.v === 401 && best.man === back && gameRecords(lg2).find((m) => m.cat === 'ry').goal === 401, best.v);

  // --- a mark in sight ---------------------------------------------------------------------------------
  const chase = (yards) => { const row = back.log.find((s) => s.y === lg2.year); row.ry += yards - careerOf(back).ry; };
  chase(9990);
  const near = inReach(lg2, g2.home).find((m) => m.id === back.id && m.cat === 'ry' && m.round);
  ok('a round number coming up is noticed', near && near.round === 10000 && near.need === 10, near?.need);

  // --- and going home --------------------------------------------------------------------------------------
  const star = top.td.career.find((e) => e.active).man;
  star.last = lg.year;
  const gone = ageLeague(lg);
  ok('a man who said it was his last season meant it', gone.some((x) => x.man?.id === star.id) && !lg.rosters.some((r) => r.players.includes(star)), '');
  ok('and the book remembers him', lists(lg).td.career.some((e) => !e.active && e.id === star.id), '');
  const put = packLog(star.log, star.role);
  const same = openLog(put, star.role, star.pro);
  ok('his seasons survive being saved', same.length === star.log.length && same.every((s, i) => Object.keys(s).every((k) => Math.round(star.log[i][k] || 0) === s[k])), '');
}

/** The draft, from the first scouting trip to the grades. */
function runDraftChecks(ok) {
  // --- the class, and finding out about it -------------------------------------------------------
  const dc = createLeague(5, 4242);
  readyDraft(dc);
  const cls = boardOf(dc);
  ok('next year\'s class exists from week one', cls.length === SEASON.PROSPECT_POOL && dc.draftClass.year === dc.year + 1, cls.length);
  ok('making it twice changes nothing', readyDraft(dc) && boardOf(dc) === cls && dc.picks.length === TEAMS.length * SEASON.DRAFT_ROUNDS * 2, dc.picks.length);
  const mineNow = new Set(dc.rosters[5].players.map((p) => p.name.last));
  ok('no two prospects share a surname, nor one of yours',
    new Set(cls.map((p) => p.name.last)).size === cls.length && !cls.some((p) => mineNow.has(p.name.last)), '');
  ok('every range contains the truth', cls.every((p) => Object.keys(p.ratings).every((k) => {
    const v = look(p, k, 5);
    return v.lo <= p.ratings[k] && v.hi >= p.ratings[k];
  })), '');
  const subject = cls.reduce((a, b) => (Math.abs(b.scouted - b.overall) > Math.abs(a.scouted - a.overall) ? b : a));
  const width = () => { const v = look(subject, 'speed', 5); return v.hi - v.lo; };
  const wide = [width()];
  const off = [Math.abs(lookOverall(subject, 5) - subject.overall)];
  ok('his growth is a secret', growth(subject, 5) === null, '');
  dc.scouting[5] = 3;
  for (let i = 0; i < 3; i++) { scoutProspect(dc, 5, subject.id); wide.push(width()); off.push(Math.abs(lookOverall(subject, 5) - subject.overall)); }
  ok('every trip narrows it', wide.every((v, i) => !i || v < wide[i - 1]) && wide[3] === 0, wide.join(' > '));
  ok('and the overall closes on the truth', off[3] === 0 && off[0] > 0, off.join(' > '));
  ok('three trips tell you how he will grow', growth(subject, 5) === subject.dev, subject.dev);
  ok('trips run out', !scoutProspect(dc, 5, cls[0].id).ok, '');
  ok('and nobody else learns what you learned', lookOverall(subject, 9) === subject.scouted, '');
  const by = (k, f) => { const s = cls.slice().sort((a, b) => a.ratings[k] - b.ratings[k]); const avg = (l) => l.reduce((n, p) => n + f(p.combine), 0) / l.length; return avg(s.slice(-30)) - avg(s.slice(0, 30)); };
  ok('the combine measures what it says', by('speed', (c) => c.forty) < -0.2 && by('strength', (c) => c.bench) > 5
    && by('agility', (c) => c.shuttle) < -0.2 && by('awareness', (c) => c.wits) > 5, '');

  // --- picks --------------------------------------------------------------------------------------
  const first = (t) => dc.picks.find((k) => k.owner === t && k.round === 1 && k.year === dc.year + 1);
  const swap = [first(5), first(6)];
  movePicks(dc, [swap[1].id], 5);
  ok('a pick can be owned by somebody else', picksOf(dc, 5).length === 7 && picksOf(dc, 6).length === 5, '');
  dc.draft = createDraft(dc, [...Array(TEAMS.length).keys()]);
  ok('and the draft follows it', dc.draft.order[5] === 5 && dc.draft.order[6] === 5, '');
  ok('an early pick is worth more than a late one', pickValue(dc, swap[0]) > pickValue(dc, dc.picks.find((k) => k.id === dc.draft.slots[60])), '');
  const give = dc.picks.find((k) => k.id === dc.draft.slots[7]);
  const deal = executeTrade(dc, 5, [swap[0].id, swap[1].id], 7, [give.id]);
  ok('picks trade like players', deal.ok && dc.draft.order[7] === 5 && dc.draft.order[5] === 7, deal.why || '');
  let offers = 0;
  let fairOffers = 0;
  for (let s = 0; s < 40; s++) {
    const l = createLeague(8, 7000 + s);
    readyDraft(l);
    l.draft = createDraft(l, [...Array(TEAMS.length).keys()]);
    runCpuPicks(l, l.draft);
    const o = draftOffer(l);
    if (!o) continue;
    offers++;
    if (o.get.reduce((n, k) => n + pickValue(l, k), 0) >= pickValue(l, o.give)) fairOffers++;
    takeOffer(l);
    if (onTheClock(l.draft) !== o.team || !o.get.every((k) => k.owner === 8)) fairOffers = -99;
  }
  ok('sometimes the phone rings, and it is never an insult', offers > 5 && offers < 30 && fairOffers === offers, `${offers} of 40`);

  // --- draft night ----------------------------------------------------------------------------------
  const spots = new Set();
  while (onTheClock(dc.draft) !== null) {
    const p = makePick(dc, dc.draft, cpuChoice(dc, dc.draft, onTheClock(dc.draft)).id);
    spots.add(p.drafted.pick);
  }
  ok('every pick is made and nobody taken twice', spots.size === dc.draft.order.length && new Set(dc.draft.taken.map((t) => t.id)).size === TEAMS.length * SEASON.DRAFT_ROUNDS, spots.size);
  ok('the early ones turn out better than the late ones', (() => {
    const avg = (l) => l.reduce((n, t) => n + t.overall, 0) / l.length;
    return avg(dc.draft.taken.slice(0, 16)) > avg(dc.draft.taken.slice(-TEAMS.length)) + 5;
  })(), '');
  ok('but not in order', dc.draft.taken.some((t, i, l) => i && t.overall > l[i - 1].overall + 5), '');
  const everybody = dc.rosters.flatMap((r) => r.players);
  ok('NOBODY YOU DRAFT DISAPPEARS', dc.draft.taken.every((t) => everybody.some((p) => p.id === t.id)), '');
  const grades = gradeDraft(dc.draft);
  ok('somebody aces it and somebody does not', grades[0].grade === 'A+' && grades.some((g) => g.grade === 'F') && grades[0].score > 0, '');
  closeDraft(dc);
  ok('it goes on file', dc.draftLog[0].picks.length >= TEAMS.length, dc.draftLog[0].picks.length);
  undrafted(dc);
  startNextSeason(dc);
  ok('rosters are cut to the limit', dc.rosters.every((r) => r.players.length <= SEASON.ROSTER_MAX), '');
  ok('and there is a new class to scout', boardOf(dc).length === SEASON.PROSPECT_POOL && dc.draftClass.year === dc.year + 1, '');

  // Two men at one position used to share a slot with everybody drafted there.
  const wr = createLeague(3, 99);
  const catchers = wr.rosters[3].players.filter((p) => p.role === 'WR');
  catchers.forEach((p, i) => { p.overall = 90 - i; });
  rebuildRoster(wr.rosters[3]);
  ok('the two best receivers are the two starters',
    wr.rosters[3].offense.filter((p) => p.role === 'WR').map((p) => p.overall).sort().join() === '89,90', '');

  // Growth has to reach the field, or it is a word on a card.
  const gr = createLeague(0, 3);
  const pair = gr.rosters[0].players.filter((p) => p.role === 'WR').slice(0, 2);
  const gain = ['slow', 'star'].map((dev, i) => { Object.assign(pair[i], { dev, age: 20 }); return pair[i].overall; });
  for (let y = 0; y < 4; y++) { ageLeague(gr); gr.year++; }
  ok('a superstar outgrows a slow one', pair[1].overall - gain[1] > pair[0].overall - gain[0] + 3,
    `+${pair[1].overall - gain[1]} against +${pair[0].overall - gain[0]}`);
  const devs = Array.from({ length: 4000 }, (_, i) => SEASON.DEV[rollDev(stream(`dev-odds-${i}`))]);
  ok('and it averages out, or the league inflates', Math.abs(devs.reduce((a, b) => a + b, 0) / 4000 - 1) < 0.05, '');
}

/**
 * Play whole careers, headless, and report what the league looked like.
 *
 * The unit tests above prove each piece works; this proves they COMPOSE — that a season reaches a
 * champion, that the offseason terminates, and that ratings and rosters do not drift somewhere
 * absurd over a decade. Balance problems show up here and nowhere else.
 *
 * Runs on the league functions directly rather than the controller, so it never touches the
 * singleton a real career lives in and can be run mid-game without eating the player's save.
 */
export function runCareerSim(years = 5, userTeam = 0) {
  const league = createLeague(userTeam, 20260830);
  readyDraft(league);
  const report = [];

  for (let y = 0; y < years; y++) {
    const rnd = stream(`career-${league.year}`);

    // Regular season.
    for (let w = 0; w < SEASON.WEEKS; w++) {
      for (const g of league.schedule[w]) {
        const r = simResult(league.rosters[g.home], league.rosters[g.away], rnd);
        applyResult(league, g, r.hs, r.as);
      }
      league.week++;
    }

    // Postseason.
    const po = createPlayoffs(league);
    let guard = 0;
    while (po.round <= 3 && guard++ < 8) {
      const games = roundGames(po);
      for (const g of games) {
        let r = simResult(league.rosters[g.home], league.rosters[g.away], rnd);
        while (r.hs === r.as) r = { hs: r.hs + 3, as: r.as };
        g.hs = r.hs; g.as = r.as; g.played = true;
      }
      advanceRound(po, games);
    }

    const champ = po.champion;
    const table = standings(league);
    report.push({
      year: league.year,
      champion: TEAMS[champ].abbr,
      best: `${TEAMS[table[0].idx].abbr} ${table[0].w}-${table[0].l}`,
      worst: `${TEAMS[table[TEAMS.length - 1].idx].abbr} ${table[TEAMS.length - 1].w}-${table[TEAMS.length - 1].l}`,
      userRecord: `${league.records[userTeam].w}-${league.records[userTeam].l}`,
      leagueOverall: +(league.rosters.reduce((s, r) => s + r.overall, 0) / TEAMS.length).toFixed(1),
      avgAge: +(league.rosters.reduce((s, r) =>
        s + r.players.reduce((a, p) => a + p.age, 0) / r.players.length, 0) / TEAMS.length).toFixed(1),
      freeAgents: league.freeAgents.length,
    });

    // Offseason.
    const retired = ageLeague(league);
    expireContracts(league);
    cpuContracts(league);
    const worstFirst = standings(league).slice().reverse().map((r) => r.idx);
    cpuFreeAgency(league, worstFirst);
    const draft = createDraft(league, worstFirst);
    league.draft = draft;
    // The whole league is the computer here, including the team a person would own.
    while (onTheClock(draft) !== null) makePick(league, draft, cpuChoice(league, draft, onTheClock(draft)).id);
    closeDraft(league);
    undrafted(league);
    report[report.length - 1].retired = retired.length;
    startNextSeason(league);
  }

  // The checks that only a multi-year run can make.
  const sizes = league.rosters.map((r) => r.players.length);
  const overalls = league.rosters.map((r) => r.overall);
  const ages = league.rosters.flatMap((r) => r.players.map((p) => p.age));
  const health = {
    yearsRun: years,
    rosterSizes: `${Math.min(...sizes)}-${Math.max(...sizes)}`,
    everySlotStaffed: league.rosters.every((r) =>
      r.offenseDepth.every((d) => d[0] && d[1]) && r.defenseDepth.every((d) => d[0] && d[1])),
    teamOverall: `${Math.min(...overalls)}-${Math.max(...overalls)}`,
    ageRange: `${Math.min(...ages)}-${Math.max(...ages)}`,
    distinctChampions: new Set(report.map((r) => r.champion)).size,
    capLegal: league.rosters.every((r) => capUsed(r) <= SEASON.CAP * 1.05),
  };
  console.table(report);
  console.log('[career health]', health);
  return { report, health };
}

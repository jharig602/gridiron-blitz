import { SEASON, RATINGS } from '../tuning.js';
import { clamp } from '../core/mathx.js';
import { stream } from '../core/rng.js';
import { TEAMS } from '../data/teams.js';
import { OFFENSE_SET, DEFENSE_SET } from '../game/formations.js';
import { makePlayer, rookieName } from '../data/roster.js';
import { KEY_RATINGS, RATING_KEYS } from '../data/ratings.js';
import { standings, isUserTeam, userTeamsOf, teamsIn } from './league.js';
import { adopt, slotForRole } from './surgery.js';

/**
 * THE DRAFT, and the year of finding out that comes before it.
 *
 * Next spring's class exists from week one. You know his school, his size and what everybody says
 * about him; you do not know if everybody is right. Every rating a prospect has is shown as a RANGE,
 * and spending a scouting trip on him narrows it. The combine, after the season, measures the things
 * a stopwatch can measure. Then forty teams pick, each with its own idea of who is good.
 *
 * The truth is on the player from the start (`ratings`, `overall`, `dev`) and nothing here or in the
 * UI may show it for an undrafted man. `look()`, `lookOverall()` and `growth()` are the only ways to
 * read one.
 */

const ALL_ROLES = [...OFFENSE_SET.map((s) => s.role), ...DEFENSE_SET.map((s) => s.role)];
const ROLES = [...new Set(ALL_ROLES)];
/** A number in -1..1 that is always the same for the same question. */
const fixed = (key) => stream(key).next() * 2 - 1;

// ---------------------------------------------------------------------------------------------
// The class
// ---------------------------------------------------------------------------------------------

/**
 * Next year's class, the picks that will choose it, and a few scouting trips. Safe to call at any
 * time: it only makes what is missing, which is also how a career from before all this catches up.
 */
export function readyDraft(league) {
  const next = league.year + 1;
  league.scouting ??= Object.fromEntries(userTeamsOf(league).map((t) => [t, SEASON.SCOUT_START]));
  league.picks = (league.picks || []).filter((k) => k.year >= next);
  for (const year of [next, next + 1]) {
    // Asked team by team: a career from the 32-team league has most of these already.
    const have = new Set(league.picks.filter((k) => k.year === year).map((k) => k.from));
    if (have.size === TEAMS.length) continue;
    for (let round = 1; round <= SEASON.DRAFT_ROUNDS; round++) {
      TEAMS.forEach((_, from) => have.has(from) || league.picks.push({ id: `pk-${year}-${round}-${from}`, year, round, from, owner: from }));
    }
  }
  if (!league.draft && league.draftClass?.year !== next) league.draftClass = makeClass(league, next);
  return league;
}

const DEV_ODDS = Object.entries(SEASON.DEV_ODDS);
export function rollDev(rnd) {
  let r = rnd.next();
  for (const [k, odds] of DEV_ODDS) if ((r -= odds) < 0) return k;
  return 'steady';
}

function makeClass(league, year) {
  const rnd = stream(`draft-${year}-${league.seed}`);
  const strong = ROLES[Math.floor(rnd.next() * ROLES.length)];
  let thin = ROLES[Math.floor(rnd.next() * ROLES.length)];
  if (thin === strong) thin = ROLES[(ROLES.indexOf(strong) + 4) % ROLES.length];

  // Nobody shares a surname with another prospect, or with a man already on your team: the roster
  // would rename one of them, and a player you scouted all year must not turn up as somebody else.
  const names = new Set(userTeamsOf(league).flatMap((t) => league.rosters[t].players.map((p) => p.name.last)));
  const prospects = [];
  for (let i = 0; i < SEASON.PROSPECT_POOL; i++) {
    let role = ALL_ROLES[Math.floor(rnd.next() * ALL_ROLES.length)];
    // A strong year is more of them and better ones. A thin year is the other thing.
    const swing = rnd.next();
    if (swing < SEASON.CLASS_SWING) role = strong;
    else if (role === thin && swing > 0.5) role = ALL_ROLES[Math.floor(rnd.next() * ALL_ROLES.length)];
    const slot = slotForRole(role);
    // A draft class is mostly ordinary with a thin top end, like every draft class.
    const tier = rnd.next();
    const lift = role === strong ? SEASON.CLASS_LIFT : role === thin ? -SEASON.CLASS_LIFT : 0;
    const centre = (tier > 0.94 ? 76 : tier > 0.75 ? 68 : tier > 0.4 ? 62 : 56) + lift + SEASON.CLASS_CENTRE;
    const p = makePlayer(rnd, role, slot.slot, { centre, keyBonus: 6, star: tier > 0.97 });
    rookieName(rnd, p, names);
    p.unit = slot.unit;
    p.slot = slot.slot;
    p.age = 21 + Math.floor(rnd.next() * 2);
    p.id = `draft-${year}-${i}`;
    p.years = SEASON.MAX_CONTRACT;
    p.salary = 1;
    p.dev = rollDev(rnd);
    p.scouted = clamp(Math.round(p.overall + (rnd.next() * 2 - 1) * SEASON.SCOUT_FUZZ), 30, 99);
    p.combine = combineFor(p);
    prospects.push(p);
  }
  // THE CONSENSUS BOARD: what everybody says, and so what everybody gets wrong together.
  prospects.sort((a, b) => b.scouted - a.scouted).forEach((p, i) => { p.board = i + 1; });
  return { year, strong, thin, prospects, combine: false };
}

/** Five drills. Each is one or two ratings and a bad night's sleep. */
function combineFor(p) {
  const at = (k) => clamp((p.ratings[k] - RATINGS.MIN) / (RATINGS.MAX - RATINGS.MIN), 0, 1);
  const n = (k) => fixed(`${p.id}-${k}`);
  return {
    forty: +(5.35 - at('speed') * 1.05 + n('forty') * 0.04).toFixed(2),
    shuttle: +(4.95 - at('agility') * 0.95 + n('shuttle') * 0.05).toFixed(2),
    vertical: Math.round(24 + at('acceleration') * 19 + n('vert') * 1.5),
    bench: Math.max(1, Math.round(5 + at('strength') * 33 + n('bench') * 2)),
    wits: Math.round(10 + at('awareness') * 38 + n('wits') * 3),
  };
}

/** Everybody still available, whether or not the draft has started. */
export const boardOf = (league) => league.draft?.prospects || league.draftClass?.prospects || [];
export const combineDone = (league) => !!(league.draft || league.draftClass?.combine);
export const classYear = (league) => league.year + 1;

/** "A deep year for receivers. Thin at guard." */
const PLURAL = { C: 'CENTERS', G: 'GUARDS', QB: 'QUARTERBACKS', RB: 'BACKS', WR: 'RECEIVERS', DL: 'LINEMEN', LB: 'LINEBACKERS', CB: 'CORNERS', S: 'SAFETIES' };
export function classHeadline(league) {
  const c = league.draft || league.draftClass;
  return c?.strong ? `DEEP AT ${PLURAL[c.strong]}, THIN AT ${PLURAL[c.thin]}` : '';
}

// ---------------------------------------------------------------------------------------------
// Scouting
// ---------------------------------------------------------------------------------------------

export const intelOn = (p, team) => p.intel?.[team] || 0;
export const isProspect = (p) => p.board != null && !p.drafted && !p.known;

/** What `team` believes about one rating: `{ lo, hi, mid }`, always containing the truth. */
export function look(p, key, team) {
  const v = p.ratings[key];
  if (!isProspect(p)) return { lo: v, hi: v, mid: v };
  const band = SEASON.SCOUT_BAND[intelOn(p, team)];
  const mid = clamp(Math.round(v + fixed(`${p.id}-${key}`) * band * 0.8), RATINGS.MIN, RATINGS.MAX);
  return { lo: Math.max(RATINGS.MIN, mid - band), hi: Math.min(RATINGS.MAX, mid + band), mid };
}

/** The one-number version. Everybody starts from the consensus and works toward the truth. */
export function lookOverall(p, team) {
  if (!isProspect(p)) return p.overall;
  return Math.round(p.overall + ((p.scouted ?? p.overall) - p.overall) * SEASON.SCOUT_BLUR[intelOn(p, team)]);
}

/** How fast he will improve, or null if `team` has not done the work to know. */
export const growth = (p, team) => (isProspect(p) && intelOn(p, team) < 3 ? null : p.dev || 'steady');

export function scoutProspect(league, team, id) {
  const p = boardOf(league).find((x) => x.id === id);
  if (!p) return { ok: false, why: 'He is gone.' };
  if (intelOn(p, team) >= 3) return { ok: false, why: 'There is nothing left to learn about him.' };
  if (!(league.scouting?.[team] > 0)) return { ok: false, why: 'No scouting trips left. You get more every week.' };
  league.scouting[team]--;
  p.intel = { ...p.intel, [team]: intelOn(p, team) + 1 };
  return { ok: true, level: p.intel[team] };
}

export function earnTrips(league, n) {
  for (const t of userTeamsOf(league)) if (league.scouting) league.scouting[t] = (league.scouting[t] || 0) + n;
}

/** The scouts' two sentences, from what they have seen rather than from what is true. */
export function report(p, team) {
  const keys = KEY_RATINGS[p.role] || RATING_KEYS;
  const seen = keys.map((k) => ({ k, v: look(p, k, team).mid })).sort((a, b) => b.v - a.v);
  return { best: seen[0].k, worst: seen[seen.length - 1].k };
}

// ---------------------------------------------------------------------------------------------
// Picks
// ---------------------------------------------------------------------------------------------

/** Worst first. Playoff teams after everybody who missed, the runner-up next to last, the champion last. */
export function draftOrder(league) {
  const po = league.playoffs;
  const inIt = new Set(po?.seeds ? po.seeds.flat() : []);
  const rank = (t) => (po?.champion === t ? 3 : po?.runnerUp === t ? 2 : inIt.has(t) ? 1 : 0);
  // Teams joining next year pick at the end of each round. They come with a full squad.
  const joining = TEAMS.map((_, i) => i).slice(teamsIn(league));
  return [...standings(league).slice().reverse().map((r) => r.idx).sort((a, b) => rank(a) - rank(b)), ...joining];
}

export const picksOf = (league, team) => (league.picks || [])
  .filter((k) => k.owner === team)
  .sort((a, b) => a.year - b.year || a.round - b.round || slotOf(league, a) - slotOf(league, b));

/** Where in the draft a pick falls, 1-based. A guess from how good the team is until the order is set. */
export function slotOf(league, k) {
  const at = league.draft?.slots?.indexOf(k.id) ?? -1;
  if (at >= 0) return at + 1;
  const byRating = league.rosters.slice().sort((a, b) => a.overall - b.overall).findIndex((r) => r.teamIndex === k.from);
  const table = standings(league);
  const at0 = table.findIndex((r) => r.idx === k.from);
  const byRecord = at0 < 0 ? TEAMS.length - 1 : table.length - 1 - at0;
  const played = k.year === league.year + 1 ? clamp(league.week / SEASON.WEEKS, 0, 1) : 0;
  return (k.round - 1) * TEAMS.length + Math.round(byRating * (1 - played) + byRecord * played) + 1;
}

/** Same currency as `tradeValue`, fitted to what a class is actually worth pick by pick. */
export function pickValue(league, k) {
  const n = slotOf(league, k) - 1;
  const [body, slow] = SEASON.PICK_BODY;
  const [top, quick] = SEASON.PICK_TOP;
  const v = body * Math.exp(-n / slow) + top * Math.exp(-n / quick);
  return Math.round(v * (k.year > league.year + 1 ? SEASON.PICK_WAIT : 1));
}

export function pickLabel(league, k) {
  const set = (league.draft?.slots?.indexOf(k.id) ?? -1) >= 0;
  const via = k.from !== k.owner ? `  (from ${TEAMS[k.from].abbr})` : '';
  return `${k.year} ROUND ${k.round}${set ? `, #${slotOf(league, k)}` : ''}${via}`;
}

/** Hand picks over. If the draft is running, the clock follows them. */
export function movePicks(league, ids, to) {
  for (const k of league.picks || []) if (ids.includes(k.id)) k.owner = to;
  const d = league.draft;
  if (!d?.slots) return;
  const owner = new Map(league.picks.map((k) => [k.id, k.owner]));
  d.order = d.slots.map((id, i) => (i < d.pick ? d.order[i] : owner.get(id) ?? d.order[i]));
}

// ---------------------------------------------------------------------------------------------
// Draft night
// ---------------------------------------------------------------------------------------------

export function createDraft(league, worstFirst) {
  readyDraft(league);
  const c = league.draftClass;
  const order = [];
  const slots = [];
  for (let round = 1; round <= SEASON.DRAFT_ROUNDS; round++) {
    for (const from of worstFirst) {
      const k = league.picks.find((x) => x.id === `pk-${c.year}-${round}-${from}`);
      slots.push(k.id);
      order.push(k.owner);
    }
  }
  // The board MOVES here rather than being shared: a save would write it twice and read back two.
  league.draftClass = { ...c, prospects: null };
  return { year: c.year, strong: c.strong, thin: c.thin, round: 1, pick: 0, order, slots, prospects: c.prospects, taken: [] };
}

/** Whose pick it is, or null when the draft is over or there is not one. */
export const onTheClock = (draft) =>
  (draft && draft.pick < draft.order.length ? draft.order[draft.pick] : null);

/** Make the pick currently on the clock. Returns the player taken. */
export function makePick(league, draft, playerId) {
  const team = onTheClock(draft);
  if (team === null) return null;
  const i = draft.prospects.findIndex((p) => p.id === playerId);
  if (i < 0) return null;

  const p = draft.prospects.splice(i, 1)[0];
  const n = draft.pick + 1;
  const each = draft.order.length / SEASON.DRAFT_ROUNDS;
  const round = Math.floor(draft.pick / each) + 1;
  const thought = lookOverall(p, team);
  p.drafted = { year: draft.year ?? league.year + 1, round, pick: n, team, thought, was: p.overall };
  p.pro = p.drafted.year;
  p.log = [];
  // Paid by where he went, not by how good he is, or his wage would give him away.
  p.salary = Math.max(1, Math.round(SEASON.ROOKIE_TOP * (1 - Math.sqrt((n - 1) / draft.order.length)) + 1));
  delete p.intel;
  adopt(league.rosters[team], p);
  draft.taken.push({
    team, round, pick: n, id: p.id, name: `${p.name.first} ${p.name.last}`, role: p.role, college: p.college,
    board: p.board, thought, overall: p.overall, dev: p.dev,
  });
  draft.pick++;
  draft.round = Math.min(SEASON.DRAFT_ROUNDS, Math.floor(draft.pick / each) + 1);
  return p;
}

/**
 * Who a computer team takes. It sees halfway from the consensus to the truth, with a lean of its own,
 * so no two teams have the same board. Then it asks whether he would actually play here.
 */
export function cpuChoice(league, draft, team) {
  const roster = league.rosters[team];
  const worst = {};
  for (const d of [...roster.offenseDepth, ...roster.defenseDepth]) {
    worst[d[0].role] = Math.min(worst[d[0].role] ?? 99, d[0].overall);
  }
  let best = null;
  let top = -Infinity;
  for (const p of draft.prospects) {
    const eye = (p.overall + p.scouted) / 2 + fixed(`${p.id}-${team}`) * SEASON.CPU_LEAN;
    const need = clamp((eye - (worst[p.role] ?? 60)) * SEASON.CPU_NEED, -6, 6);
    if (eye + need > top) { top = eye + need; best = p; }
  }
  return best;
}

/** One computer pick. Null if a person is on the clock, or nobody is. */
export function cpuPick(league, draft) {
  const team = onTheClock(draft);
  if (team === null || isUserTeam(league, team)) return null;
  const best = cpuChoice(league, draft, team);
  return best ? { team, player: makePick(league, draft, best.id) } : null;
}

/** Run computer picks until a person is on the clock, or the draft ends. */
export function runCpuPicks(league, draft) {
  const made = [];
  for (let m = cpuPick(league, draft); m; m = cpuPick(league, draft)) made.push(m);
  return made;
}

/**
 * THE PHONE RINGS. Somebody further down wants your pick and offers theirs plus another. Whether
 * they call is decided by the pick, so leaving the screen and coming back does not get a new offer.
 */
export function draftOffer(league) {
  const d = league.draft;
  const me = onTheClock(d);
  if (me === null || !d.slots || !isUserTeam(league, me)) return null;
  const give = league.picks.find((k) => k.id === d.slots[d.pick]);
  const roll = stream(`offer-${give.id}-${league.seed}`);
  if (roll.next() > SEASON.OFFER_ODDS) return null;
  const price = pickValue(league, give);
  const start = Math.floor(roll.next() * 6);
  for (let i = 0; i < 12; i++) {
    const at = d.pick + 3 + ((start + i) % 12);
    const them = d.order[at];
    if (them == null || isUserTeam(league, them)) continue;
    const swap = league.picks.find((k) => k.id === d.slots[at]);
    const have = pickValue(league, swap);
    const extra = picksOf(league, them)
      .filter((k) => k !== swap && !(d.slots.indexOf(k.id) >= 0 && d.slots.indexOf(k.id) <= at))
      .map((k) => ({ k, total: have + pickValue(league, k) }))
      .filter((x) => x.total >= price * 1.02 && x.total <= price * 1.5)
      .sort((a, b) => a.total - b.total)[0];
    if (extra) return { team: them, to: me, give, get: [swap, extra.k] };
  }
  return null;
}

export function takeOffer(league) {
  const o = draftOffer(league);
  if (!o) return null;
  movePicks(league, [o.give.id], o.team);
  movePicks(league, o.get.map((k) => k.id), o.to);
  return o;
}

// ---------------------------------------------------------------------------------------------
// The morning after
// ---------------------------------------------------------------------------------------------

/** [grade, down to this share of the league]. */
const CURVE = [['A+', 0.09], ['A', 0.25], ['B', 0.5], ['C', 0.78], ['D', 0.94], ['F', 1]];

/** Marked on the truth, against what a pick that high should have brought, and on a curve. */
export function gradeDraft(draft) {
  const worth = (t) => t.overall + ((SEASON.DEV[t.dev] ?? 1) - 1) * SEASON.DEV_WORTH;
  const ideal = draft.taken.map(worth).sort((a, b) => b - a);
  const rows = TEAMS.map((_, team) => {
    const picks = draft.taken.filter((t) => t.team === team);
    const score = picks.length ? picks.reduce((s, t) => s + worth(t) - ideal[t.pick - 1], 0) / picks.length : null;
    return { team, picks, score };
  }).sort((a, b) => (b.score ?? -99) - (a.score ?? -99));
  const graded = rows.filter((r) => r.score !== null).length;
  rows.forEach((r, i) => {
    r.grade = r.score === null ? '–' : CURVE.find(([, upTo]) => (i + 1) / graded <= upTo + 0.001)[0];
  });
  return rows;
}

/** File it, so years from now you can see how they all turned out. */
export function closeDraft(league) {
  const d = league.draft;
  d.grades = gradeDraft(d).map(({ team, grade }) => ({ team, grade }));
  const keep = d.taken.filter((t) => t.round === 1 || isUserTeam(league, t.team));
  league.draftLog = [{ year: d.year, picks: keep.map(({ dev, college, ...t }) => t) }, ...(league.draftLog || [])]
    .slice(0, SEASON.DRAFT_LOG);
}

/** The ones nobody called. They look for work like anybody else, and are no longer a mystery. */
export function undrafted(league) {
  const left = (league.draft?.prospects || []).sort((a, b) => a.board - b.board).slice(0, SEASON.UNDRAFTED);
  for (const p of left) {
    p.years = 0;
    p.known = true;
    p.pro = league.year + 1;
    p.log = [];
    delete p.intel;
    league.freeAgents.push(p);
  }
}

/** Better than you thought (1), worse (-1), or near enough. Going unscouted is what makes it a gamble. */
export const surprise = (now, thought) => (now - thought >= SEASON.STEAL ? 1 : thought - now >= SEASON.BUST ? -1 : 0);

/** Everybody picked for this season, for the booth and for the award. */
export const rookiesOn = (league, team) => league.rosters[team].players
  .filter((p) => p.drafted?.year === league.year).sort((a, b) => a.drafted.pick - b.drafted.pick);

/** The best first-year man in the league, among those who actually start. */
export function rookieOfTheYear(league) {
  const rnd = stream(`roy-${league.year}-${league.seed}`);
  const field = league.rosters.flatMap((r, team) => rookiesOn(league, team)
    .filter((p) => p.string === 1).map((p) => ({ p, team, v: p.overall + rnd.next() * 6 })));
  const w = field.sort((a, b) => b.v - a.v)[0];
  return w ? { name: `${w.p.name.first} ${w.p.name.last}`, role: w.p.role, team: w.team, pick: w.p.drafted.pick } : null;
}

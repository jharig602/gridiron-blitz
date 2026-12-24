import { COMMENTARY } from '../tuning.js';
import { clamp } from '../core/mathx.js';

/**
 * GAME MEMORY — what the announcers have watched happen.
 *
 * This is the layer that separates "an announcer" from "a soundboard". Everything the booth can
 * say that references the past reads from here: per-player counting stats, per-team totals,
 * momentum, and a log of moments worth calling back to.
 *
 * STRICT RULE, from the design: nothing in this file is ever read by gameplay. Momentum in
 * particular is commentary-only — it exists to tell the booth that a game has turned, and must
 * never feed back into the simulation. `DBG.validate()` asserts this.
 *
 * The game engine decides what happened. This decides what is worth remembering about it.
 */

const blankTeam = () => ({
  score: 0,
  largestLead: 0,
  previousLargestLead: 0,
  unanswered: 0,          // points scored since the opponent last scored
  drives: 0,
  touchdowns: 0,
  fieldGoals: 0,
  punts: 0,
  runs: 0,
  passes: 0,
  turnovers: 0,           // giveaways
  takeaways: 0,
  sacksMade: 0,
  sacksAllowed: 0,
  rushYards: 0,
  passYards: 0,
  fourthDownAttempts: 0,
  fourthDownConversions: 0,
  redZoneTrips: 0,
  redZoneTouchdowns: 0,
  threeAndOuts: 0,
  bigHits: 0,
  momentum: 0,            // -100..100, commentary only
  /** Consecutive scoring drives, and consecutive drives without points. */
  scoringStreak: 0,
  scorelessStreak: 0,
});

const blankPlayer = (e) => ({
  ref: e,
  team: e.team,
  num: e.num,
  role: e.role,

  // passing
  attempts: 0, completions: 0, passYards: 0, passTD: 0, interceptions: 0, sacksTaken: 0,
  consecutiveCompletions: 0, consecutiveIncompletions: 0,

  // rushing
  carries: 0, rushYards: 0, rushTD: 0, longestRun: 0, brokenTackles: 0, fumbles: 0,

  // receiving
  targets: 0, catches: 0, drops: 0, recYards: 0, recTD: 0, longestCatch: 0,

  // defense
  tackles: 0, sacks: 0, ints: 0, forcedFumbles: 0, defTD: 0, bigHits: 0,

  /** Set when he does something bad; cleared by a redemption. Drives the redemption stories. */
  lastMistake: null,
  lastMistakeAt: -999,
  lastBigPlayAt: -999,
});

export function createMemory() {
  return {
    teams: [blankTeam(), blankTeam()],
    players: new Map(),
    /** Notable moments, newest last. Capped — see COMMENTARY.MOMENT_LOG. */
    moments: [],
    plays: 0,
    quarter: 1,
    clock: 0,
    /** Which team led at the last change of lead, so lead changes can be detected. */
    leader: null,
    leadChanges: 0,
    /** Every score, in order: who, how, how far, when, and what it made the scoreboard. */
    scores: [],
    /** The possession going on now: { team, plays, yards, start }. */
    drive: null,
    /** Every giveaway, in order. */
    giveaways: [],
    /** Play summaries, newest last, capped. Used for "what has been happening lately". */
    recent: [],

    /**
     * What the SEASON knows about this game — the flat fact record from `season/index.js`, or
     * null in an exhibition. Deliberately a plain data record and never a league object:
     * `commentary/` may not import `season/`, exactly as it may not import `game/`.
     *
     * It starts null so a reset clears it. `brain.setSeason()` is called AFTER the reset when a
     * league fixture kicks off, and with null for every other game.
     */
    season: null,
  };
}

/**
 * WHO A PLAYER IS — not which body he is wearing.
 *
 * `state.offense` and `state.defense` are fixed pools of entities repainted to whichever team has
 * the ball, so one entity is many players over a game. Keying memory by the entity added BOTH
 * quarterbacks' passing into one line, and the booth could blame one man for the other's picks.
 * Keyed by team, name and number instead; an entity with no name (tests, the sandbox) falls back
 * to itself.
 */
const playerKey = (e) => (e.name ? `${e.team}|${e.name.first} ${e.name.last}|${e.num}` : e);

export function playerMem(mem, e) {
  if (!e) return null;
  const key = playerKey(e);
  let p = mem.players.get(key);
  if (!p) {
    p = blankPlayer(e);
    mem.players.set(key, p);
  }
  // The body that is HIM right now. Refreshed on every touch, because the pool entity he was last
  // seen in may be somebody else by the next possession — and the name goes with it, so anything
  // naming him later (the halftime show) never reads a repainted body.
  p.ref = e;
  p.name = e.name;
  return p;
}

/**
 * Record a notable moment so the booth can refer back to it later.
 *
 * `weight` is how much it deserves to be remembered; callbacks prefer heavy, recent moments and
 * old light ones fade out of contention naturally rather than needing to be deleted.
 */
export function remember(mem, kind, opts = {}) {
  mem.moments.push({
    kind,
    at: mem.plays,
    quarter: mem.quarter,
    team: opts.team ?? null,
    player: opts.player ?? null,
    yards: opts.yards ?? 0,
    weight: opts.weight ?? 1,
    text: opts.text ?? null,
    /** His name NOW. The body in `player` may be somebody else by the time this is brought up. */
    name: opts.player?.name?.last ?? null,
    /** Set once the booth has actually referenced it, so it isn't used twice. */
    usedAt: null,
  });
  if (mem.moments.length > COMMENTARY.MOMENT_LOG) mem.moments.shift();
}

/**
 * Find a moment worth calling back to.
 *
 * Score = weight, decayed by how long ago it happened. A dropped pass three plays ago is worth
 * mentioning; the same drop twenty plays back is not, and this makes that fall out of the maths
 * rather than needing a rule.
 */
export function findCallback(mem, filter = {}) {
  let best = null;
  let bestScore = COMMENTARY.CALLBACK_FLOOR;
  for (const m of mem.moments) {
    if (m.usedAt != null) continue;
    if (filter.kind && m.kind !== filter.kind) continue;
    if (filter.player && m.player !== filter.player) continue;
    if (filter.team != null && m.team !== filter.team) continue;
    if (filter.notPlay && m.at === filter.notPlay) continue;
    if (filter.suits && !filter.suits(m)) continue;
    const age = mem.plays - m.at;
    if (age < (filter.minAge ?? 1)) continue;
    const score = m.weight * Math.pow(COMMENTARY.CALLBACK_DECAY, age);
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

export function useCallback(mem, moment) {
  if (moment) moment.usedAt = mem.plays;
}

// ---------------------------------------------------------------------------------------------
// Momentum
// ---------------------------------------------------------------------------------------------

/**
 * Nudge a team's momentum, and the opponent's the other way.
 *
 * Momentum is a READING of the game, not an input to it. Nothing in `game/` may import this.
 */
export function shiftMomentum(mem, team, amount) {
  if (team == null) return;
  mem.teams[team].momentum = clamp(mem.teams[team].momentum + amount, -100, 100);
  mem.teams[1 - team].momentum = clamp(mem.teams[1 - team].momentum - amount * 0.6, -100, 100);
}

/** Decay both teams toward neutral. Real seconds. */
export function decayMomentum(mem, dt) {
  for (const t of mem.teams) {
    const d = COMMENTARY.MOMENTUM_DECAY * dt;
    t.momentum = t.momentum > 0 ? Math.max(0, t.momentum - d) : Math.min(0, t.momentum + d);
  }
}

/** Points a team has scored since the opponent last did. */
export function updateScoring(mem, team, points) {
  const t = mem.teams[team];
  const o = mem.teams[1 - team];
  t.score += points;
  t.unanswered += points;
  o.unanswered = 0;

  const lead = t.score - o.score;
  if (lead > t.largestLead) {
    t.previousLargestLead = t.largestLead;
    t.largestLead = lead;
  }

  // Lead change?
  const nowLeader = t.score > o.score ? team : o.score > t.score ? 1 - team : null;
  if (nowLeader != null && mem.leader != null && nowLeader !== mem.leader) {
    mem.leadChanges++;
    remember(mem, 'leadChange', { team: nowLeader, weight: 3 });
  }
  if (nowLeader != null) mem.leader = nowLeader;
}

/** A compact read of the game state, for the narrative detectors and the planner. */
export function situation(mem, g) {
  const a = mem.teams[0].score;
  const b = mem.teams[1].score;
  const margin = Math.abs(a - b);
  const leader = a === b ? null : a > b ? 0 : 1;
  const total = a + b;
  const lateQuarter = g.quarter >= 4;
  return {
    margin,
    leader,
    trailer: leader == null ? null : 1 - leader,
    tied: a === b,
    total,
    blowout: margin >= COMMENTARY.BLOWOUT_MARGIN,
    oneScore: margin <= 8,
    shootout: total >= COMMENTARY.SHOOTOUT_TOTAL && g.quarter >= 3,
    defensiveBattle: total <= COMMENTARY.LOW_SCORING_TOTAL && g.quarter >= 3,
    lateGame: lateQuarter && g.clock <= COMMENTARY.LATE_CLOCK,
    finalMinute: g.quarter === 4 && g.clock <= 60,
    // No clock in overtime, so nothing said about it may mention one.
    overtime: g.quarter > 4,
    quarter: g.quarter,
    clock: g.clock,
  };
}

import { FIELD, RULES } from '../tuning.js';
import { clamp } from '../core/mathx.js';
import { quarterSeconds } from './settings.js';
import { toGain } from './perks.js';

/**
 * Down, distance, possession, and the clock.
 *
 * Phases:
 *   'playcall' — cards are up, play clock running, no game clock
 *   'presnap'  — formations set, waiting on the snap
 *   'live'     — ball in play
 *   'dead'     — whistle blown; late hits are still legal for LATE_HIT_WINDOW
 *   'score'    — celebration beat before the next drive
 *   'overtime' — the coin toss and the rules, before the overtime kickoff
 *   'final'    — game over
 *
 * Remember the invariant from formations.js: the offense ALWAYS drives toward +y. A change of
 * possession mirrors the spot (y -> 100 - y) instead of reversing anyone's direction.
 */

export function createGame(humanTeam = 0) {
  return {
    phase: 'playcall',
    phaseT: 0,

    possession: 0,
    humanTeam,

    losY: RULES.DRIVE_START_Y,
    ballX: FIELD.WIDTH / 2,
    down: 1,
    firstDownY: RULES.DRIVE_START_Y + FIELD.FIRST_DOWN,

    quarter: 1,
    clock: quarterSeconds(),
    playClock: RULES.PLAY_CLOCK,

    score: [0, 0],
    /** The score at the end of each quarter that has finished. */
    quarters: [],
    cards: [],
    defCards: [],
    playCall: null,
    defCall: null,
    cardIndex: 0,

    lastResult: '',
    playsRun: 0,
    driveStartY: RULES.DRIVE_START_Y,

    /** A quarter boundary waiting on the current play to finish. See tickClock(). */
    pendingBoundary: null,
    /** Overtime, or null in regulation. See startOvertime(). */
    ot: null,
    /** Clock stopped at the whistle — incompletion, out of bounds, turnover, score, spike. */
    clockStopped: false,
    /** A kneel or a spike in progress: the play resolves itself and nobody moves. */
    clockPlay: null,
  };
}

export const mirrorY = (y) => 100 - y;
export const mirrorX = (x) => FIELD.WIDTH - x;

/**
 * Spot the ball on the nearest hash.
 *
 * A play that ends between the hashes is spotted where it ended; a play that ends outside one
 * is brought back to that hash. So the hashes are literally the leftmost and rightmost the ball
 * is ever placed, which is what makes them worth painting on the turf — every snap starts on or
 * between them, and a snap from the left hash gives you a cramped short side and a wide field
 * to the right.
 */
export const toHash = (x) => clamp(x, FIELD.HASH_L, FIELD.HASH_R);

export function isHumanOffense(g) {
  return g.possession === g.humanTeam;
}

export function toGo(g) {
  return Math.max(0, g.firstDownY - g.losY);
}

/** Hand the ball to `team` at `startY` (in that team's own driving frame). */
export function newDrive(g, team, startY = RULES.DRIVE_START_Y) {
  g.possession = team;
  g.losY = clamp(startY, FIELD.Y_MIN + 1, 99);
  g.ballX = FIELD.WIDTH / 2;
  g.down = 1;
  g.firstDownY = Math.min(g.losY + toGain(team), 100);
  g.driveStartY = g.losY;
  g.phase = 'playcall';
  g.phaseT = 0;
  g.playClock = RULES.PLAY_CLOCK;
}

/**
 * Spot the ball after a play that ended in bounds.
 * Returns a result string for the announcer/HUD.
 */
export function spotBall(g, endY, endX) {
  const gained = endY - g.losY;
  g.losY = clamp(endY, FIELD.Y_MIN + 1, 99.5);
  g.ballX = toHash(endX);
  g.playsRun++;

  if (g.losY >= g.firstDownY) {
    g.down = 1;
    g.firstDownY = Math.min(g.losY + toGain(g.possession), 100);
    return { result: 'first', gained };
  }

  g.down++;
  if (g.down > RULES.DOWNS) return { result: 'downs', gained };
  return { result: 'next', gained };
}

/** Possession flips. `atY` is in the CURRENT offense's frame; it gets mirrored for the new one. */
export function turnover(g, atY, atX = FIELD.WIDTH / 2) {
  const newTeam = 1 - g.possession;
  const y = clamp(mirrorY(clamp(atY, FIELD.Y_MIN, 100)), 1, 99);
  newDrive(g, newTeam, y);
  g.ballX = toHash(mirrorX(atX));
  return newTeam;
}

/**
 * Tackled behind your own goal line: two points to the defense, and they get the ball.
 *
 * Without this the line of scrimmage simply marches backwards past zero and pins at the
 * Y_MIN clamp, leaving the drive permanently stuck behind the endzone.
 */
export function scoreSafety(g) {
  const scoring = 1 - g.possession;
  g.score[scoring] += RULES.SAFETY_POINTS;
  newDrive(g, scoring, RULES.DRIVE_START_Y);
  return scoring;
}

export function scoreTouchdown(g) {
  const team = g.possession;
  // SIX only. The extra point is now a real timing kick (main.js startPat) which adds the
  // seventh point itself — leaving the automatic PAT in here made touchdowns worth eight.
  g.score[team] += RULES.TD_POINTS;
  // A score stops the clock, and the kickoff restarts it at the next snap.
  g.clockStopped = true;
  g.phase = 'score';
  g.phaseT = 0;
  return team;
}

/**
 * Advance the game clock.
 *
 * THE CLOCK HITTING ZERO DOES NOT END THE PLAY. A quarter expires at the whistle, not
 * mid-snap — running the boundary immediately kills a live play, which at best snatches away a
 * touchdown that was about to happen and at worst leaves the game in `final` with bodies still
 * moving. So when time runs out during a live play the boundary is parked in `g.pendingBoundary`
 * and the play is allowed to finish; `applyBoundary()` runs it at the next play call. The same
 * goes for time running out in a dead ball — every boundary is applied in one place.
 *
 * THE CLOCK STOPS AT THE WHISTLE on an incompletion, a ball carried out of bounds, a turnover
 * or a score — `g.clockStopped`, set in `endPlay()` and cleared at the snap. A stopped clock
 * freezes through the dead-ball beat, and the huddle runoff in `beginPlayCall()` is skipped, so
 * a stop is worth the dead-ball window plus `RULES.RUNOFF_SECONDS`. That is what makes throwing
 * it away near the sideline a real decision and what gives KNEEL and SPIKE a reason to exist.
 *
 * The clock still never runs while the CARDS are up. Charging a player for reading his own menu
 * fights pillar 3, so the cost of a play call is the fixed runoff instead — same pressure on the
 * game, none of it on the person deciding.
 *
 * Returns `'pending'` when the clock ran out — it is always deferred now — or null.
 */
export function tickClock(g, dt) {
  if (g.phase === 'final' || g.ot) return null;
  if (g.phase !== 'live' && g.phase !== 'dead') return null;
  // The whistle has blown and the clock is stopped: the dead-ball beat costs nothing.
  // Nor does the rest of it once the ball is down: looking at a play longer must not make the game shorter.
  if (g.phase === 'dead' && (g.clockStopped || g.phaseT > RULES.DEAD_CLOCK)) return null;

  g.clock -= dt * RULES.CLOCK_SCALE;
  if (g.clock > 0) return null;

  g.clock = 0;
  if (g.pendingBoundary) return 'pending';

  // ALWAYS deferred to the next play call, live ball or dead. Applying it on the spot in a dead
  // ball used to just tick the quarter number over: nothing was told, so the half went by with no
  // halftime and a quarter could end in silence. The play call is where every boundary is handled
  // — banner, whistle, the halftime show, the final — so that is where they all go.
  g.pendingBoundary = g.quarter >= RULES.QUARTERS ? 'final' : g.quarter === 2 ? 'half' : 'quarter';
  return 'pending';
}

/**
 * The huddle. Charged once per play, when the next play is called, and skipped whenever the
 * clock is stopped.
 *
 * A fixed charge rather than a running clock during the play call: the player is not on a timer
 * while he reads his cards, but the GAME still spends time between snaps, which is the only way
 * a clock stoppage can be worth anything. Returns true if it ran the quarter out.
 */
export function chargeRunoff(g) {
  if (g.ot || g.clockStopped || g.pendingBoundary || g.phase === 'final') return false;
  if (g.clock <= 0) return false;
  g.clock = Math.max(0, g.clock - RULES.RUNOFF_SECONDS);
  if (g.clock > 0) return false;
  g.pendingBoundary = g.quarter >= RULES.QUARTERS ? 'final' : g.quarter === 2 ? 'half' : 'quarter';
  return true;
}

/**
 * Is 0:00 the end of something? After the first and third the teams change ends and the same drive goes on, so
 * there is nothing to hurry for and nothing to run out. Overtime has no clock at all.
 */
export const clockMatters = (g) => !g.ot && (g.quarter === 2 || g.quarter >= RULES.QUARTERS);

/**
 * Run a deferred quarter boundary. Called from the dead-ball path once a play that ran past
 * 0:00 has finished. Returns the boundary that fired, or null if none was waiting.
 */
export function applyBoundary(g) {
  const boundary = g.pendingBoundary || (g.clock <= 0 ? (g.quarter >= RULES.QUARTERS ? 'final' : g.quarter === 2 ? 'half' : 'quarter') : null);
  g.pendingBoundary = null;
  if (!boundary || g.ot) return null;

  if (boundary === 'final' && g.score[0] === g.score[1]) { g.quarters.push(g.score.slice()); return 'overtime'; }
  if (boundary === 'final') {
    g.phase = 'final';
    g.phaseT = 0;
    return 'final';
  }
  g.quarters.push(g.score.slice());
  g.quarter++;
  g.clock = quarterSeconds();
  return boundary;
}

/**
 * OVERTIME. No clock. Both teams get the ball, and after that the next score wins. A defense that
 * scores, or a lead the other side has already had its chance to answer, ends it on the spot. So a
 * coin toss alone never beats anybody, and nothing that is played can finish level.
 *
 * `had[t]` is true once team t has had the ball and given it up; `ball` is who has it now.
 */
export function startOvertime(g, receiving) {
  g.ot = { ball: receiving, had: [false, false] };
  g.quarter = RULES.QUARTERS + 1;
  g.clock = 0;
  g.pendingBoundary = null;
}

function passBall(ot, team) {
  if (ot.ball === team) return ot;
  const had = ot.had.slice();
  had[ot.ball] = true;
  return { ball: team, had };
}

/** Is overtime settled, if `next` has the ball from here? Asks without changing anything. */
export function overtimeOver(g, next) {
  if (!g.ot || g.score[0] === g.score[1]) return false;
  // Through whoever holds it now first, so an interception run all the way back counts as a turn.
  const ot = passBall(passBall(g.ot, g.possession), next);
  const behind = g.score[0] < g.score[1] ? 0 : 1;
  return next !== behind || ot.had[behind];
}

/** The ball is `next`'s from here. */
export function overtimeMove(g, next) {
  if (g.ot) g.ot = passBall(passBall(g.ot, g.possession), next);
}

/** Level, and somebody has already had a turn: whoever scores now wins. */
export const nextScoreWins = (g) => !!g.ot && g.score[0] === g.score[1] && (g.ot.had[0] || g.ot.had[1]);

/** Where overtime stands, in a few words for the scoreboard. */
export function overtimeLabel(g) {
  if (nextScoreWins(g)) return 'NEXT SCORE WINS';
  const lead = g.score[g.possession] - g.score[1 - g.possession];
  return lead < 0 ? 'SCORE OR LOSE' : 'BOTH TEAMS GET THE BALL';
}

/** True while a play is being allowed to finish after the clock has already hit zero. */
export const quarterExpiring = (g) => !!g.pendingBoundary;

/** Play clock during selection. Returns true if it expired and a play was auto-picked. */
export function tickPlayClock(g, dt) {
  if (g.phase !== 'playcall') return false;
  g.playClock -= dt;
  if (g.playClock > 0) return false;
  g.playClock = 0;
  return true;
}

export function downLabel(g) {
  const ord = ['1ST', '2ND', '3RD', '4TH'][clamp(g.down - 1, 0, 3)];
  const yards = Math.ceil(toGo(g));
  if (g.firstDownY >= 100) return `${ord} & GOAL`;
  return `${ord} & ${yards}`;
}

export function clockLabel(g) {
  if (g.ot) return 'OT';
  const m = Math.floor(Math.max(0, g.clock) / 60);
  const s = Math.floor(Math.max(0, g.clock) % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function quarterLabel(g) {
  if (g.phase === 'final') return g.ot ? 'FINAL IN OVERTIME' : 'FINAL';
  if (g.ot) return overtimeLabel(g);
  return ['1ST', '2ND', '3RD', '4TH'][clamp(g.quarter - 1, 0, 3)];
}

import { RULES, FIELD } from '../tuning.js';

/**
 * PLAY SUMMARIES — the fact record for one play.
 *
 * The architectural rule this file serves, from the design brief:
 *
 *   THE GAME ENGINE DECIDES WHAT HAPPENED.
 *   THE COMMENTARY SYSTEM DECIDES WHAT IS INTERESTING ABOUT WHAT HAPPENED.
 *   THE DIALOGUE GENERATOR DECIDES HOW TO SAY IT.
 *
 * Everything downstream — narrative detection, importance scoring, the planner, the generator —
 * reads a `PlaySummary` and NOTHING ELSE from the game. Nothing downstream may reach into
 * `state` or the entities to check something it wishes it had. If a line needs a fact, the fact
 * gets added here first, where it is recorded from the authoritative source once.
 *
 * That constraint is what keeps generated commentary from ever becoming a source of game state.
 *
 * @typedef {Object} PlaySummary
 * @property {number}  index          play number within the game
 * @property {'run'|'pass'|'kick'|'punt'|'kickoff'|'other'} playType
 * @property {string}  result         'gain'|'loss'|'touchdown'|'interception'|'fumble'|
 *                                    'incomplete'|'sack'|'field_goal'|'missed_field_goal'|
 *                                    'turnover_on_downs'|'punt'|'safety'
 * @property {number}  yards          net yards, signed
 * @property {number}  offense        team index with the ball at the snap
 * @property {number}  defense        team index defending
 * @property {number}  down
 * @property {number}  distance       yards to go at the snap
 * @property {number}  yardLine       line of scrimmage at the snap
 * @property {Object}  passer
 * @property {Object}  receiver
 * @property {Object}  runner
 * @property {Object[]} tacklers
 * @property {number}  brokenTackles
 * @property {boolean} wasThirdDown
 * @property {boolean} wasFourthDown
 * @property {boolean} convertedFirstDown
 * @property {boolean} occurredInRedZone
 * @property {boolean} occurredInFinalMinute
 * @property {boolean} scoringPlay
 * @property {boolean} turnover
 * @property {boolean} defensiveScore
 * @property {boolean} causedLeadChange
 * @property {boolean} tiedGame
 * @property {number}  biggestHit     force of the hardest hit on the play
 * @property {boolean} contested      the catch was made in coverage
 */

/** A fresh, empty summary for a play about to be run. */
export function beginSummary(g, index) {
  return {
    index,
    playType: 'other',
    result: 'gain',
    yards: 0,

    offense: g.possession,
    defense: 1 - g.possession,
    down: g.down,
    distance: Math.max(0, g.firstDownY - g.losY),
    yardLine: g.losY,
    quarter: g.quarter,
    clock: g.clock,

    playId: g.playCall ? g.playCall.id : null,
    defId: g.defCall ? g.defCall.id : null,

    passer: null,
    receiver: null,
    runner: null,
    tacklers: [],
    intercepter: null,
    sacker: null,
    fumbler: null,
    recoveredBy: null,

    brokenTackles: 0,
    biggestHit: 0,
    bigHitBy: null,
    contested: false,
    dropped: false,
    brokenUpBy: null,

    wasThirdDown: g.down === 3,
    wasFourthDown: g.down === RULES.DOWNS,
    convertedFirstDown: false,
    occurredInRedZone: g.losY >= 100 - COMMENTARY_REDZONE,
    occurredInFinalMinute: g.quarter === 4 && g.clock <= 60,
    scoringPlay: false,
    turnover: false,
    defensiveScore: false,
    causedLeadChange: false,
    tiedGame: false,
    points: 0,
    scoringTeam: null,

    /** Scores before the play, so lead changes can be detected without asking the game twice. */
    scoreBefore: [g.score[0], g.score[1]],
  };
}

const COMMENTARY_REDZONE = 20;

/**
 * Finish a summary once the play is dead. `g` is the game AFTER resolution, so score and
 * possession already reflect what happened.
 */
export function finishSummary(s, g, endY) {
  if (endY != null) s.yards = endY - s.yardLine;

  const before = s.scoreBefore;
  const after = g.score;
  const dA = after[0] - before[0];
  const dB = after[1] - before[1];
  if (dA || dB) {
    s.scoringPlay = true;
    s.points = dA || dB;
    s.scoringTeam = dA ? 0 : 1;
  }

  const leaderBefore = before[0] === before[1] ? null : before[0] > before[1] ? 0 : 1;
  const leaderAfter = after[0] === after[1] ? null : after[0] > after[1] ? 0 : 1;
  s.causedLeadChange = leaderAfter != null && leaderBefore != null && leaderAfter !== leaderBefore;
  s.tiedGame = leaderAfter == null && leaderBefore != null;

  s.convertedFirstDown = s.yards >= s.distance && !s.turnover && !s.scoringPlay;
  return s;
}

/** Human-readable one-liner, for the debug log. */
export function describeSummary(s) {
  const parts = [`#${s.index}`, `Q${s.quarter}`, `${s.down}&${Math.ceil(s.distance)}`, s.playType, s.result];
  if (s.yards) parts.push(`${s.yards > 0 ? '+' : ''}${s.yards.toFixed(1)}yd`);
  if (s.scoringPlay) parts.push(`${s.points}pts`);
  if (s.turnover) parts.push('TURNOVER');
  if (s.causedLeadChange) parts.push('LEAD CHANGE');
  return parts.join(' ');
}

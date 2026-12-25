import { createGame, startOvertime, overtimeOver, overtimeMove, nextScoreWins, applyBoundary, tickClock, chargeRunoff, clockLabel, overtimeLabel, clockMatters } from './playstate.js';

/**
 * `DBG.overtimeTest()` — who wins, and when. Each case is written as a run of possessions.
 *
 * Home (0) gets it first throughout. `drive(points)` is the team with the ball scoring that many and
 * kicking off; `lose()` is a punt, a turnover or a fourth down that failed; `taken(points)` is the
 * defense scoring.
 */
export function runOvertimeTest() {
  const results = [];
  const ok = (name, cond, detail = '') => results.push({ name, pass: !!cond, detail: String(detail) });

  const play = (...steps) => {
    const g = createGame(0);
    g.score = [14, 14];
    startOvertime(g, 0);
    g.possession = 0;
    let over = false;
    const next = (team) => {
      if (over) throw new Error('played on after it was over');
      over = overtimeOver(g, team);
      if (!over) { overtimeMove(g, team); g.possession = team; }
    };
    for (const [what, points = 0] of steps) {
      if (what === 'drive') { g.score[g.possession] += points; next(1 - g.possession); }
      if (what === 'lose') next(1 - g.possession);
      // The game flips possession to the scorers before it counts the points, then they kick off.
      if (what === 'taken') { const by = 1 - g.possession; g.possession = by; g.score[by] += points; next(1 - by); }
      if (what === 'safety') { const by = 1 - g.possession; g.possession = by; g.score[by] += 2; next(by); }
    }
    return { over, g, winner: g.score[0] === g.score[1] ? null : g.score[0] > g.score[1] ? 0 : 1 };
  };
  const d = (p) => ['drive', p];
  const lose = ['lose'];

  const at = (quarter) => clockMatters({ quarter, ot: null });
  ok('the clock only matters before the half and at the end', !at(1) && at(2) && !at(3) && at(4));
  ok('and never in overtime', !clockMatters(play().g));
  ok('scoring first does not end it', !play(d(7)).over);
  ok('not even on a field goal', !play(d(3)).over);
  ok('the other side can answer', !play(d(7), d(7)).over);
  ok('and then the next score wins', nextScoreWins(play(d(7), d(7)).g) && play(d(7), d(7), d(3)).over);
  ok('failing to answer loses', play(d(3), lose).over && play(d(3), lose).winner === 0);
  ok('answering a field goal with a touchdown wins', play(d(3), d(6)).winner === 1 && play(d(3), d(6)).over);
  ok('a missed extra point can lose it', play(d(7), d(6)).over && play(d(7), d(6)).winner === 0);
  ok('come up empty first and any score beats you', play(lose, d(3)).over && play(lose, d(3)).winner === 1);
  ok('two empty drives carry on', !play(lose, lose).over);
  ok('and the next score wins from there', play(lose, lose, lose, d(3)).over);
  ok('an interception run back wins at once', play(['taken', 6]).over && play(['taken', 6]).winner === 1);
  ok('so does one that adds to a lead', play(d(7), ['taken', 6]).over && play(d(7), ['taken', 6]).winner === 0);
  ok('and a safety', play(['safety']).over && play(['safety']).winner === 1);

  const g = createGame(0);
  g.quarter = 4;
  g.score = [10, 10];
  g.pendingBoundary = 'final';
  ok('level after four goes to overtime', applyBoundary(g) === 'overtime' && g.phase !== 'final');
  startOvertime(g, 1);
  g.phase = 'live';
  ok('which has no clock', tickClock(g, 60) === null && !chargeRunoff(g) && !g.pendingBoundary && clockLabel(g) === 'OT');
  ok('and says both sides get a turn', overtimeLabel(g) === 'BOTH TEAMS GET THE BALL', overtimeLabel(g));
  const won = createGame(0);
  won.quarter = 4;
  won.score = [10, 7];
  won.pendingBoundary = 'final';
  ok('a game with a winner still just ends', applyBoundary(won) === 'final' && won.phase === 'final');

  const fails = results.filter((r) => !r.pass);
  if (fails.length) console.error('DBG.overtimeTest FAILED', fails);
  return { pass: !fails.length, passed: results.length - fails.length, total: results.length, fails, results };
}

import { PLAYBOOK } from '../tuning.js';
import { TEAMS } from './teams.js';
import { ROUTES, PLAYS, playsIn } from '../game/formations.js';
import { RUN_PLAYS, PASS_PLAYS } from '../game/plays.js';
import { makePlayer, resetPlayer } from '../game/entities.js';
import { updatePlayer } from '../game/physics.js';
import { driveOffense, makeBrain } from '../game/offense.js';
import { driveDefense, makeDefBrain } from '../game/defense.js';
import { playbookFor, allPlaysFor, bookDistance } from './playbooks.js';

/**
 * `DBG.playbookTest()` — the playbooks are real, distinct, and complete.
 *
 * "Each team should have a unique playbook" is a claim, and a claim needs a number. So this
 * measures the overlap between all 496 pairs rather than eyeballing two of them — the first
 * version of the selection scored every play and kept the highest, which is deterministic given a
 * bias, and quietly produced one pair of IDENTICAL books out of 32.
 *
 * The completeness checks matter just as much. A playbook with a hole in it is not a style, it is
 * a broken team: whatever its bias, every book has to be able to run inside, get outside, throw
 * something quick and take a shot.
 */
export function runPlaybookTest() {
  const results = [];
  const ok = (name, cond, detail = '') => results.push({ name, pass: !!cond, detail: String(detail) });

  // --- the pool -------------------------------------------------------------------------------
  ok('the pool is deep enough to draw distinct books from',
    RUN_PLAYS.length >= PLAYBOOK.RUNS_PER_TEAM * 1.8, `${RUN_PLAYS.length} runs for books of ${PLAYBOOK.RUNS_PER_TEAM}`);
  ok('and the same for passes',
    PASS_PLAYS.length >= PLAYBOOK.PASSES_PER_TEAM * 1.8, `${PASS_PLAYS.length} passes for books of ${PLAYBOOK.PASSES_PER_TEAM}`);

  const ids = PLAYS.map((p) => p.id);
  ok('every play id is unique', new Set(ids).size === ids.length,
    `${ids.length} plays, ${new Set(ids).size} ids`);
  ok('every play has a name and a blurb', PLAYS.every((p) => p.name && p.blurb), '');
  ok('every play has a category', PLAYS.every((p) => ['run', 'pass', 'special'].includes(p.category)), '');

  // A typo'd route name silently becomes `go`, so the play still "works" and is quietly wrong.
  const badRoute = [];
  for (const p of PLAYS) {
    for (const r of p.assign || []) if (!ROUTES[r]) badRoute.push(`${p.id}:${r}`);
  }
  ok('every assigned route actually exists', badRoute.length === 0, badRoute.join(', ') || 'all valid');
  ok('every play assigns all three eligibles',
    PLAYS.every((p) => Array.isArray(p.assign) && p.assign.length === 3), '');

  // handoffTo / pitchTo index the eligibles list, so anything outside 0..2 hands off to nobody.
  const badTarget = PLAYS.filter((p) =>
    (p.handoffTo != null && (p.handoffTo < 0 || p.handoffTo > 2))
    || (p.pitchTo != null && (p.pitchTo < 0 || p.pitchTo > 2)));
  ok('handoff and pitch targets are real eligibles', badTarget.length === 0,
    badTarget.map((p) => p.id).join(', ') || 'all valid');
  ok('every run play says who gets the ball',
    RUN_PLAYS.every((p) => p.handoffTo != null || p.pitchTo != null), '');

  // --- one book -------------------------------------------------------------------------------
  const book = playbookFor(0);
  ok('a book is the configured size',
    book.run.length === PLAYBOOK.RUNS_PER_TEAM && book.pass.length === PLAYBOOK.PASSES_PER_TEAM,
    `${book.run.length} runs, ${book.pass.length} passes`);
  ok('a book carries no duplicates',
    new Set(allPlaysFor(0).map((p) => p.id)).size === allPlaysFor(0).length, '');
  ok('books are deterministic', playbookFor(0) === playbookFor(0), '');
  ok('and stable in content across calls',
    allPlaysFor(3).map((p) => p.id).join() === allPlaysFor(3).map((p) => p.id).join(), '');

  // --- all forty -------------------------------------------------------------------------
  const sigs = TEAMS.map((t, i) => allPlaysFor(i).map((p) => p.id).sort().join(','));
  ok('every team has a DIFFERENT playbook', new Set(sigs).size === TEAMS.length,
    `${new Set(sigs).size} distinct of ${TEAMS.length}`);

  let minD = 1;
  let sum = 0;
  let pairs = 0;
  for (let a = 0; a < TEAMS.length; a++) {
    for (let b = a + 1; b < TEAMS.length; b++) {
      const d = bookDistance(a, b);
      minD = Math.min(minD, d);
      sum += d;
      pairs++;
    }
  }
  ok('no two books are near-identical', minD >= 0.15, `closest pair differs by ${(minD * 100).toFixed(0)}%`);
  ok('books differ meaningfully on average', sum / pairs >= 0.3,
    `average ${(sum / pairs * 100).toFixed(0)}% different across ${pairs} pairs`);

  // --- completeness ---------------------------------------------------------------------------
  const needs = ['inside', 'outside', 'short', 'deep', 'antiblitz'];
  const gaps = [];
  for (let i = 0; i < TEAMS.length; i++) {
    const tags = new Set(allPlaysFor(i).flatMap((p) => p.tags || []));
    for (const n of needs) if (!tags.has(n)) gaps.push(`${TEAMS[i].abbr} has no ${n}`);
  }
  ok('every book can do everything', gaps.length === 0, gaps.slice(0, 4).join('; ') || 'no gaps');

  const staples = ['dive', 'slants', 'curls', 'verts'];
  const missingStaple = [];
  for (let i = 0; i < TEAMS.length; i++) {
    const has = new Set(allPlaysFor(i).map((p) => p.id));
    for (const s of staples) if (!has.has(s)) missingStaple.push(`${TEAMS[i].abbr}:${s}`);
  }
  ok('the staples are in every book', missingStaple.length === 0,
    missingStaple.slice(0, 4).join(', ') || 'all present');

  // --- bias actually shows --------------------------------------------------------------------
  const avgTag = (bias, tag) => {
    const teams = TEAMS.map((t, i) => i).filter((i) => TEAMS[i].bias === bias);
    if (!teams.length) return 0;
    return teams.reduce((s, i) =>
      s + allPlaysFor(i).filter((p) => (p.tags || []).includes(tag)).length, 0) / teams.length;
  };
  ok('AIR teams carry more deep shots than BLITZ teams',
    avgTag('AIR', 'deep') > avgTag('BLITZ', 'deep'),
    `AIR ${avgTag('AIR', 'deep').toFixed(1)} vs BLITZ ${avgTag('BLITZ', 'deep').toFixed(1)}`);
  ok('RUN teams carry more inside runs than AIR teams',
    avgTag('RUN', 'inside') > avgTag('AIR', 'inside'),
    `RUN ${avgTag('RUN', 'inside').toFixed(1)} vs AIR ${avgTag('AIR', 'inside').toFixed(1)}`);
  ok('BLITZ teams carry more blitz-beaters than AIR teams',
    avgTag('BLITZ', 'antiblitz') >= avgTag('AIR', 'antiblitz'),
    `BLITZ ${avgTag('BLITZ', 'antiblitz').toFixed(1)} vs AIR ${avgTag('AIR', 'antiblitz').toFixed(1)}`);

  // --- the seam the game actually calls through -------------------------------------------------
  ok('playsIn with a team returns that team\'s book',
    playsIn('run', 0).length === PLAYBOOK.RUNS_PER_TEAM, `${playsIn('run', 0).length}`);
  ok('playsIn without a team returns the whole pool',
    playsIn('run').length === RUN_PLAYS.length, `${playsIn('run').length}`);
  ok('special teams is the same for everybody',
    playsIn('special', 0).length === playsIn('special').length, '');
  ok('two teams get different run cards',
    playsIn('run', 0).map((p) => p.id).join() !== playsIn('run', 7).map((p) => p.id).join(), '');

  // --- what they do once it is called ---------------------------------------------------------
  // A finished route has to stay finished. He used to run back to its last point for as long as the play went on,
  // while every throw went to where he ought to have been.
  const body = (x, y, team, more) => { const e = makePlayer({ num: 1, team, ai: team ? makeDefBrain() : makeBrain() }); resetPlayer(e, x, y); return Object.assign(e, { slow: 1 }, more); };
  const game = { losY: 30, ballX: 26, playCall: { kind: 'pass' } };
  const wr = body(10, 30, 0, { role: 'WR', eligible: true, assignment: 'route', slotIdx: 1, routeStep: 0, route: [{ x: 10, y: 38 }, { x: 16, y: 40 }] });
  const qb = body(26, 26, 0, { role: 'QB', assignment: 'qb' });
  const held = { state: 'carried', carrier: qb, x: 26, y: 26, z: 1 };
  let back = 0;
  for (let i = 0; i < 300; i++) {
    wr.slow = 1;
    updatePlayer(wr, driveOffense(wr, { ball: held, defense: [], offense: [wr, qb], play: game.playCall, game, dt: 1 / 120, rand: Math.random }), 1 / 120);
    if (wr.routeStep >= 2 && wr.vy < 0) back++;
  }
  ok('a receiver who has finished his route keeps going up the field', wr.y > 52 && back < 20, `reached ${wr.y.toFixed(0)}, ${back} of 300 frames going back`);

  // Round the end with the ball: whoever is in front of him has to come and get him.
  const meet = (x, vx, vy) => {
    Object.assign(qb, { x, y: 29, vx, vy });
    const lb = body(x + 4, 38, 1, { role: 'LB', assignment: 'cover', coverTarget: null });
    const p = driveDefense(lb, { ball: held, offense: [qb], defense: [lb], eligibles: [], game, dt: 1 / 120, rand: () => 1, defPlay: {} });
    return p.moveY;
  };
  ok('a linebacker comes up to meet a quarterback who has left the pocket', meet(38, 14, 3) < -0.3, meet(38, 14, 3).toFixed(2));
  qb.y = 34;
  const lb = body(38, 40, 1, { role: 'LB', assignment: 'cover', coverTarget: null });
  Object.assign(qb, { x: 38, vx: 0, vy: 15 });
  const pad = driveDefense(lb, { ball: held, offense: [qb], defense: [lb], eligibles: [], game, dt: 1 / 120, rand: () => 1, defPlay: {} });
  ok('and does not back away from him down the field', pad.moveY < 0, pad.moveY.toFixed(2));

  const fails = results.filter((r) => !r.pass);
  const out = { pass: fails.length === 0, passed: results.length - fails.length, total: results.length, fails, results };
  if (fails.length) console.error('DBG.playbookTest FAILED', fails);
  else console.log(`DBG.playbookTest: all ${results.length} checks pass`);
  return out;
}

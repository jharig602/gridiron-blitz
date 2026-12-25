import { KICK, STADIUM } from '../tuning.js';
import { TEAMS } from '../data/teams.js';
import { kickerFor } from '../data/kickers.js';
import {
  GOAL_X, GOAL_Y, rangeOf, planKick, simulateKick, judgeCrossing, swayAt, windDrift, cpuKick, claimFor, jinxed,
} from './kicking.js';

/**
 * `DBG.kickTest()` — the field goal does what the design says it does.
 *
 * Every lever gets an assertion, because a lever that stops working looks exactly like one that
 * works: the ring still fills and the ball still flies. Both kicking ratings are measured the way
 * `ratingsTest` measures the others — a rating with no hook is decoration.
 */
export function runKickTest() {
  const results = [];
  const ok = (name, cond, detail = '') => results.push({ name, pass: !!cond, detail: String(detail) });

  const avg = { kicking: { power: 75, accuracy: 75 }, foot: 'R' };
  const calm = { x: 0, y: 0 };
  const mid = (plan) => plan.need + plan.band / 2;
  const at = (d, k = avg, w = calm) => planKick(k, GOAL_X, GOAL_Y - d, w);

  // --- the basic contract ------------------------------------------------------------------
  for (const d of [20, 40]) {
    const p = at(d);
    ok(`a clean strike from ${d} is good`, simulateKick(p, GOAL_X, mid(p)).result, simulateKick(p, GOAL_X, mid(p)).reason);
  }
  const p40 = at(40);
  ok('not enough leg falls short', simulateKick(p40, GOAL_X, p40.need - 0.08).reason === 'SHORT',
    simulateKick(p40, GOAL_X, p40.need - 0.08).reason);
  const over = simulateKick(p40, GOAL_X, Math.min(1, p40.need + p40.band + 0.15));
  ok('overcooking it well past the band hooks it wide', !over.result, over.reason);
  ok('...and a right-footer hooks LEFT', over.crossX < GOAL_X, `crossed at ${over.crossX?.toFixed(2)}`);
  const lefty = at(40, { ...avg, foot: 'L' });
  const overL = simulateKick(lefty, GOAL_X, Math.min(1, lefty.need + lefty.band + 0.15));
  ok('...and a left-footer hooks RIGHT', overL.crossX > GOAL_X, `crossed at ${overL.crossX?.toFixed(2)}`);
  ok('the ring spreads kicks across it: a PAT needs much less than a 50-yarder',
    at(50).need - at(20).need > 0.35, `20yd ${at(20).need.toFixed(2)} vs 50yd ${at(50).need.toFixed(2)}`);

  // --- wind ----------------------------------------------------------------------------------
  const gale = { x: KICK.WIND_MAX, y: 0 };
  const p45w = at(45, avg, gale);
  const drift = windDrift(p45w, gale);
  ok('a full crosswind moves the ball yards, not inches', Math.abs(drift) > 3, `${drift.toFixed(2)} yd`);
  ok('aiming dead centre into it misses', !simulateKick(p45w, GOAL_X, mid(p45w), gale).result,
    simulateKick(p45w, GOAL_X, mid(p45w), gale).reason);
  ok('aiming upwind of it makes it', simulateKick(p45w, GOAL_X - drift, mid(p45w), gale).result,
    simulateKick(p45w, GOAL_X - drift, mid(p45w), gale).reason);
  const head = at(45, avg, { x: 0, y: -KICK.WIND_ALONG_MAX }).need;
  const tail = at(45, avg, { x: 0, y: KICK.WIND_ALONG_MAX }).need;
  ok('a headwind needs more leg than a tailwind', head > tail + 0.04, `head ${head.toFixed(2)} tail ${tail.toFixed(2)}`);

  // --- the two ratings -----------------------------------------------------------------------
  const weakLeg = { ...avg, kicking: { power: 50, accuracy: 75 } };
  const bigLeg = { ...avg, kicking: { power: 98, accuracy: 75 } };
  ok('POWER: a bigger leg has more range', rangeOf(bigLeg) > rangeOf(weakLeg) + 8,
    `${rangeOf(weakLeg).toFixed(1)} vs ${rangeOf(bigLeg).toFixed(1)} yd`);
  ok('POWER: ...and needs less of the ring from the same spot', at(45, bigLeg).need < at(45, weakLeg).need - 0.1,
    `${at(45, weakLeg).need.toFixed(2)} vs ${at(45, bigLeg).need.toFixed(2)}`);
  ok('a kick past his range cannot be made', at(rangeOf(weakLeg) + 4, weakLeg).need > 1,
    `need ${at(rangeOf(weakLeg) + 4, weakLeg).need.toFixed(2)}`);
  const shaky = { ...avg, kicking: { power: 75, accuracy: 50 } };
  const steady = { ...avg, kicking: { power: 75, accuracy: 98 } };
  ok('ACCURACY: a steadier kicker sways less', at(45, steady).sway < at(45, shaky).sway * 0.7,
    `${at(45, shaky).sway.toFixed(2)} vs ${at(45, steady).sway.toFixed(2)} yd`);
  ok('the sway widens as the ring fills — nerves', (() => {
    const p = at(45);
    let calmPeak = 0;
    let fullPeak = 0;
    for (let t = 0; t < 6; t += 0.01) {
      calmPeak = Math.max(calmPeak, Math.abs(swayAt(p, t, 0)));
      fullPeak = Math.max(fullPeak, Math.abs(swayAt(p, t, 1)));
    }
    return fullPeak > calmPeak * 1.3;
  })(), '');
  ok('longer kicks sway more', at(55).sway > at(20).sway * 1.5, `${at(20).sway.toFixed(2)} vs ${at(55).sway.toFixed(2)}`);

  // --- the woodwork --------------------------------------------------------------------------
  const half = STADIUM.POST_WIDTH / 2;
  ok('clipping an upright is a doink', judgeCrossing(GOAL_X + half, STADIUM.CROSSBAR_Z + 3).doink === 'right', '');
  ok('clipping the crossbar is a doink', judgeCrossing(GOAL_X, STADIUM.CROSSBAR_Z).doink === 'bar', '');
  ok('well inside and above is good', judgeCrossing(GOAL_X + 1, STADIUM.CROSSBAR_Z + 3).result === true, '');
  ok('well outside is wide', judgeCrossing(GOAL_X - half - 2, STADIUM.CROSSBAR_Z + 3).reason === 'WIDE LEFT', '');
  ok('under the bar is short', judgeCrossing(GOAL_X, STADIUM.CROSSBAR_Z - 1).reason === 'SHORT', '');

  // --- the kickers ---------------------------------------------------------------------------
  const ks = TEAMS.map((t, i) => kickerFor(i));
  ok('every team has a kicker', ks.every((k) => k && k.role === 'K' && k.kicking), '');
  ok('kickers are deterministic', kickerFor(5) === kickerFor(5) && kickerFor(5).name.last === ks[5].name.last, '');
  ok('kickers differ', new Set(ks.map((k) => `${k.kicking.power}-${k.kicking.accuracy}`)).size > 20,
    `${new Set(ks.map((k) => `${k.kicking.power}-${k.kicking.accuracy}`)).size} distinct of 32`);
  ok('some kickers are left-footed', ks.some((k) => k.foot === 'L') && ks.some((k) => k.foot === 'R'), '');

  // --- the CPU kicks like a kicker, not a robot -----------------------------------------------
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const rate = (d) => {
    let made = 0;
    let n = 0;
    for (const k of ks) {
      const skill = Math.min(0.95, Math.max(0.15, 0.3 + ((k.kicking.accuracy - 50) / 100) * 0.9));
      for (let r = 0; r < 12; r++) {
        const w = { x: (rnd() * 2 - 1) * KICK.WIND_MAX * 0.7, y: 0 };
        const plan = planKick(k, GOAL_X, GOAL_Y - d, w);
        const c = cpuKick(plan, w, skill, rnd);
        if (simulateKick(plan, c.aim, c.fill, w, rnd).result) made++;
        n++;
      }
    }
    return made / n;
  };
  const r20 = rate(20);
  const r52 = rate(52);
  ok('the CPU makes nearly every extra point', r20 > 0.9, `${(r20 * 100).toFixed(0)}%`);
  ok('...and misses a real share from 52', r52 > 0.4 && r52 < 0.85, `${(r52 * 100).toFixed(0)}%`);

  // --- the jinx ------------------------------------------------------------------------------
  const J = KICK.JINX;
  const all = (season, today, d) => new Set(Array.from({ length: 60 }, () => { const c = claimFor(season, today, d, rnd); return c && `${c.tag}${c.tag === 'jUnder' ? c.x : c.tag === 'jToday' ? c.today : c.n}`; }));
  const has = (s, ...k) => s.size === k.length && k.every((x) => s.has(x));
  ok('nobody brags about a kicker who has done nothing', has(all([30, 41], [], 35), null) && has(all([], [], 35), null), '');
  ok('perfect all year, and he hears about it', all([30, 41, 22, 51], [], 35).has('jPerfect4'), '');
  ok('a miss from 52 leaves him spotless from under 50', has(all([30, 41, -52, 22, 47], [], 38), 'jUnder50'), [...all([30, 41, -52, 22, 47], [], 38)].join());
  ok('...which is nothing to say before a 51-yarder', has(all([30, 41, -52, 22, 47], [], 51), null), '');
  ok('a miss today ends it', has(all([30, 41, -52, 22, 47], [-33], 38), null), [...all([30, 41, -52, 22, 47], [-33], 38)].join());
  ok('a long run of makes counts from the last miss', all([-30, 31, 32, 33, 34, 35], [], 54).has('jRow5'), '');
  ok('and so does a good day', all([-30], [31, 32], 40).has('jToday2'), '');
  const hexed = jinxed(p40);
  ok('THE JINX: the target swings wider and the green is smaller', hexed.sway > p40.sway * 1.3 && hexed.band < p40.band * 0.8 && hexed.need === p40.need && hexed !== p40, '');
  const [fine, cursed] = [1, J.CPU].map((nerve) => {
    let made = 0;
    for (const k of ks) for (let r = 0; r < 24; r++) {
      const plan = nerve < 1 ? jinxed(planKick(k, GOAL_X, GOAL_Y - 45)) : planKick(k, GOAL_X, GOAL_Y - 45);
      const c = cpuKick(plan, calm, Math.min(0.95, Math.max(0.15, (0.3 + ((k.kicking.accuracy - 50) / 100) * 0.9) * nerve)), rnd);
      if (simulateKick(plan, c.aim, c.fill, calm, rnd).result) made++;
    }
    return made / ks.length / 24;
  });
  ok('...and the computer feels it from 45, without being sunk by it', fine - cursed > 0.08 && cursed > 0.4, `${(fine * 100).toFixed(0)}% and ${(cursed * 100).toFixed(0)}%`);

  const fails = results.filter((r) => !r.pass);
  const out = { pass: fails.length === 0, passed: results.length - fails.length, total: results.length, fails, results };
  if (fails.length) console.error('DBG.kickTest FAILED', fails);
  else console.log(`DBG.kickTest: all ${results.length} checks pass`);
  return out;
}

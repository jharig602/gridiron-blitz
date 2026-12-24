import { SIM, RATINGS, MOVE, TURBO, BALL, SQUAD } from '../tuning.js';
import { stream } from '../core/rng.js';
import { makePlayer } from '../game/entities.js';
import { updatePlayer } from '../game/physics.js';
import { resolveContacts } from '../game/hits.js';
import { throwTo, fumbleChance } from '../game/ball.js';
import { createCoach } from '../game/coach.js';
import { NULL_PAD } from '../core/input.js';
import {
  applyRatings, RATING_KEYS, catchBonusOf, accuracyErrorOf, throwSpeedOf,
  hitMultOf, intMultOf, blockMultOf, routeSpeedOf, returnSpeedOf, bestReturner, puntReturnYards,
  shiftyOf, tacklerOf,
} from './ratings.js';
import { rosterFor, leagueOveralls, setRosterProvider } from './roster.js';

/**
 * DOES A RATING ACTUALLY DO ANYTHING?
 *
 * DESIGN.md: *"Ratings must visibly change play — if a rating can't be felt on the field, it
 * shouldn't exist."* That is easy to write and easy to quietly violate: a rating gets added to
 * the model, displayed in a menu, and never wired to anything. Nothing breaks, the number just
 * means nothing.
 *
 * So every rating in the model is asserted here to produce a MEASURABLE difference between a 40
 * and a 99, by running the actual system it feeds — real physics steps, real contact resolution,
 * real throws. A rating that stops mattering fails this rather than becoming decoration.
 *
 * Run with `DBG.ratingsTest()`.
 */

const pad = (moveX, moveY, turbo = false) => ({
  ...NULL_PAD, moveX, moveY, mag: Math.min(1, Math.hypot(moveX, moveY)), turbo,
});

function rated(overrides = {}, role = 'RB') {
  const e = makePlayer({ x: 26, y: 20, num: 1 });
  e.role = role;
  e.ratings = {};
  for (const k of RATING_KEYS) e.ratings[k] = 70;
  Object.assign(e.ratings, overrides);
  e.traits = [];
  applyRatings(e);
  return e;
}

/** Distance covered in `seconds` from rest, holding the stick forward. */
function sprint(e, seconds, turbo = false) {
  const y0 = e.y;
  const n = Math.round(seconds / SIM.DT);
  for (let i = 0; i < n; i++) updatePlayer(e, pad(0, 1, turbo), SIM.DT);
  return e.y - y0;
}

/**
 * Every assertion here is about the GENERATED league, so the suite runs against the pristine
 * rosters even when a career is installed.
 *
 * Without this, "every team has at least one star" fails the moment a career team's last star
 * retires — a true fact about that league, reported as a broken generator. Borrow the seam, hand
 * it back; same contract as DBG.seasonTest().
 */
export function runRatingsTest() {
  const borrowed = setRosterProvider(null);
  try {
    return ratingsAssertions();
  } finally {
    setRosterProvider(borrowed);
  }
}

function ratingsAssertions() {
  const results = [];
  const check = (name, pass, detail) => results.push({ name, pass: !!pass, detail });
  const LO = RATINGS.MIN;
  const HI = RATINGS.MAX;

  // --- speed -----------------------------------------------------------------------------
  {
    const slow = sprint(rated({ speed: LO }), 2);
    const fast = sprint(rated({ speed: HI }), 2);
    check('speed changes distance covered', fast > slow + 1.5,
      `${slow.toFixed(2)}yd vs ${fast.toFixed(2)}yd over 2s`);
  }

  // --- acceleration ----------------------------------------------------------------------
  {
    const slow = sprint(rated({ acceleration: LO }), 0.35);
    const fast = sprint(rated({ acceleration: HI }), 0.35);
    check('acceleration changes burst off the line', fast > slow + 0.15,
      `${slow.toFixed(3)}yd vs ${fast.toFixed(3)}yd over 0.35s`);
  }

  // --- agility ---------------------------------------------------------------------------
  {
    const turn = (agility) => {
      const e = rated({ agility });
      for (let i = 0; i < Math.round(0.8 / SIM.DT); i++) updatePlayer(e, pad(0, 1, true), SIM.DT);
      const before = e.facing;
      for (let i = 0; i < Math.round(0.25 / SIM.DT); i++) updatePlayer(e, pad(1, 0, true), SIM.DT);
      return Math.abs(e.facing - before);
    };
    const stiff = turn(LO);
    const quick = turn(HI);
    check('agility changes turn rate', quick > stiff * 1.05,
      `${stiff.toFixed(3)}rad vs ${quick.toFixed(3)}rad in 0.25s`);
  }

  // --- strength (mass -> knockback resisted) ----------------------------------------------
  {
    const knock = (strength) => {
      const victim = rated({ strength });
      victim.x = 26; victim.y = 30; victim.vx = 0; victim.vy = 0;
      const hitter = rated({ strength: 80, tackle: 80 }, 'LB');
      // Inside HIT.RADIUS*2 (1.7yd) or resolveContacts never sees them touch at all.
      hitter.team = 1; hitter.x = 26; hitter.y = 28.8;
      hitter.vy = 14; hitter.speed = 14;
      const evs = [];
      resolveContacts([hitter, victim], evs, { carrier: victim });
      const y0 = victim.y;
      for (let i = 0; i < Math.round(1.0 / SIM.DT); i++) updatePlayer(victim, NULL_PAD, SIM.DT);
      return Math.hypot(victim.x - 26, victim.y - y0);
    };
    const light = knock(LO);
    const heavy = knock(HI);
    check('strength resists knockback', light > heavy + 0.5,
      `40-strength flung ${light.toFixed(2)}yd, 99-strength ${heavy.toFixed(2)}yd`);
  }

  // --- tackle ------------------------------------------------------------------------------
  {
    const force = (tackle) => {
      const hitter = rated({ tackle }, 'LB');
      hitter.team = 1; hitter.x = 26; hitter.y = 28.8; hitter.vy = 14; hitter.speed = 14;
      const victim = rated({ strength: 70 });
      victim.x = 26; victim.y = 30;
      const evs = [];
      resolveContacts([hitter, victim], evs, { carrier: victim });
      const hit = evs.find((e) => e.type === 'hit');
      return hit ? hit.force : 0;
    };
    const weak = force(LO);
    const strong = force(HI);
    check('tackle changes hit force', strong > weak * 1.2,
      `force ${weak.toFixed(1)} vs ${strong.toFixed(1)}`);
  }

  // --- hands -------------------------------------------------------------------------------
  {
    const lo = catchBonusOf(rated({ hands: LO }, 'WR'), false);
    const hi = catchBonusOf(rated({ hands: HI }, 'WR'), false);
    check('hands changes catch chance', hi > lo + 0.15,
      `catch bonus ${lo.toFixed(3)} vs ${hi.toFixed(3)}`);
    const loC = catchBonusOf(rated({ hands: LO }, 'WR'), true);
    const hiC = catchBonusOf(rated({ hands: HI }, 'WR'), true);
    check('hands matters MORE in traffic', (hiC - loC) > (hi - lo),
      `open gap ${(hi - lo).toFixed(3)}, contested gap ${(hiC - loC).toFixed(3)}`);
  }

  // --- throwAccuracy -----------------------------------------------------------------------
  {
    const lo = accuracyErrorOf(rated({ throwAccuracy: LO }, 'QB'));
    const hi = accuracyErrorOf(rated({ throwAccuracy: HI }, 'QB'));
    check('throwAccuracy changes placement error', lo > hi * 3,
      `error cone ${lo.toFixed(2)}yd at 40 vs ${hi.toFixed(2)}yd at 99`);

    // And that the cone actually reaches the ball: throw the same pass with both quarterbacks
    // and measure how far apart the aim points end up.
    const spread = (throwAccuracy) => {
      const qb = rated({ throwAccuracy, throwPower: 70 }, 'QB');
      qb.x = 26; qb.y = 20;
      const wr = rated({ speed: 70 }, 'WR');
      wr.x = 26; wr.y = 40; wr.vy = 8; wr.route = null;
      let s = 12345;
      const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
      let sum = 0;
      const N = 80;
      for (let i = 0; i < N; i++) {
        const b = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
        const T = throwTo(b, qb, wr, 0.3, r);
        // Where the ball is actually headed, versus straight at the receiver.
        const landX = b.x + b.vx * T;
        const landY = b.y + b.vy * T;
        sum += Math.hypot(landX - wr.x, landY - (wr.y + wr.vy * T));
      }
      return sum / N;
    };
    const wild = spread(LO);
    const sharp = spread(HI);
    check('…and the error reaches the actual throw', wild > sharp + 0.8,
      `mean miss ${wild.toFixed(2)}yd at 40 vs ${sharp.toFixed(2)}yd at 99`);
  }

  // --- throwPower --------------------------------------------------------------------------
  {
    const lo = throwSpeedOf(rated({ throwPower: LO }, 'QB'));
    const hi = throwSpeedOf(rated({ throwPower: HI }, 'QB'));
    check('throwPower changes ball speed', hi > lo * 1.15,
      `${lo.toFixed(3)}x vs ${hi.toFixed(3)}x`);
  }

  // --- awareness ---------------------------------------------------------------------------
  {
    const lo = intMultOf(rated({ awareness: LO }, 'CB'));
    const hi = intMultOf(rated({ awareness: HI }, 'CB'));
    check('awareness changes interception chance', hi > lo * 1.5,
      `${lo.toFixed(2)}x vs ${hi.toFixed(2)}x`);
  }

  // --- stamina -----------------------------------------------------------------------------
  {
    const held = (stamina) => {
      const e = rated({ stamina });
      e.turbo = e.turboMax;
      let t = 0;
      while (e.turbo > 0 && t < 12) {
        updatePlayer(e, pad(0, 1, true), SIM.DT);
        t += SIM.DT;
      }
      return t;
    };
    const lo = held(LO);
    const hi = held(HI);
    check('stamina changes how long turbo lasts', hi > lo + 0.4,
      `${lo.toFixed(2)}s vs ${hi.toFixed(2)}s`);
  }

  // --- route -------------------------------------------------------------------------------
  {
    const lo = routeSpeedOf(rated({ route: LO }, 'WR'));
    const hi = routeSpeedOf(rated({ route: HI }, 'WR'));
    check('route changes separation speed', hi > lo * 1.05, `${lo.toFixed(3)}x vs ${hi.toFixed(3)}x`);
  }

  // --- strength on blocking ------------------------------------------------------------------
  {
    const lo = blockMultOf(rated({ strength: LO }, 'G'));
    const hi = blockMultOf(rated({ strength: HI }, 'G'));
    check('strength changes block strength', hi > lo * 1.3, `${lo.toFixed(3)}x vs ${hi.toFixed(3)}x`);
  }

  // --- traits -------------------------------------------------------------------------------
  {
    const plain = rated({ tackle: 70 }, 'LB');
    const head = rated({ tackle: 70 }, 'LB');
    head.traits = ['Headhunter'];
    check('Headhunter increases hit force', hitMultOf(head) > hitMultOf(plain) * 1.3,
      `${hitMultOf(plain).toFixed(2)} vs ${hitMultOf(head).toFixed(2)}`);

    const glue = rated({ hands: 70 }, 'WR');
    glue.traits = ['Glue Hands'];
    check('Glue Hands helps in traffic', catchBonusOf(glue, true) > catchBonusOf(rated({ hands: 70 }, 'WR'), true) + 0.15,
      'contested catch bonus');

    const wheels = rated({ stamina: 70 });
    wheels.traits = ['Wheels'];
    applyRatings(wheels);
    check('Wheels slows turbo drain', wheels.turboDrainMult < 0.8, `${wheels.turboDrainMult}`);
  }

  // --- returns ------------------------------------------------------------------------------
  // The rating exists because the returner used to be `eligibles[0]` — the halfback, every game,
  // every kick. Both of its hooks are asserted here: who gets picked, and whether he is better.
  {
    const slow = rated({ returns: LO });
    const fast = rated({ returns: HI });
    check('returns gives a return man a speed edge', returnSpeedOf(fast) > returnSpeedOf(slow) + 0.1,
      `${returnSpeedOf(slow).toFixed(3)} vs ${returnSpeedOf(fast).toFixed(3)}`);
    check('and an unrated body is left alone', returnSpeedOf(makePlayer()) === 1,
      `${returnSpeedOf(makePlayer())}`);

    const back = { role: 'RB', ratings: { returns: 55, speed: 80 } };
    const specialist = { role: 'CB', ratings: { returns: 92, speed: 78 } };
    check('the best returns rating fields the kick',
      bestReturner([back, specialist]) === specialist, '');
    check('and it is not simply the fastest man',
      bestReturner([back, specialist]).ratings.speed < back.ratings.speed, '');

    // Across the real league the returner must not always be the same position, or the rating has
    // changed nothing about what you actually see.
    const roles = new Set();
    for (let t = 0; t < 32; t++) {
      const pool = rosterFor(t).players.filter((p) => ['RB', 'WR', 'CB', 'S'].includes(p.role));
      const r = bestReturner(pool);
      if (r) roles.add(r.role);
    }
    check('return men come from more than one position', roles.size >= 2,
      [...roles].join(', '));

    // Punts are abstracted, so `returns` reaches them as yardage.
    const rnd = stream('punt-return-test');
    const avg = (p) => {
      let s = 0;
      for (let i = 0; i < 400; i++) s += puntReturnYards(p, () => rnd.next());
      return s / 400;
    };
    const poorAvg = avg({ ratings: { returns: LO } });
    const goodAvg = avg({ ratings: { returns: HI } });
    check('a good return man brings punts back further', goodAvg > poorAvg + 2,
      `${poorAvg.toFixed(1)}yd vs ${goodAvg.toFixed(1)}yd`);
    check('and a punt return is never negative', poorAvg >= 0 && goodAvg >= 0, '');
  }

  // --- rosters ------------------------------------------------------------------------------
  {
    const r0 = rosterFor(0);
    // 14 starters and two men behind each — see roster.js. Asserted against the depth charts
    // rather than a literal, so adding a third-stringer does not silently fail here.
    const expect = (r0.offenseDepth.length + r0.defenseDepth.length) * SQUAD.DEPTH;
    check('a roster is starters plus backups', r0.players.length === expect,
      `${r0.players.length} (expected ${expect})`);
    const surnames = new Set(r0.players.map((p) => p.name.last));
    check('surnames are unique within a roster', surnames.size === r0.players.length,
      `${surnames.size}/${r0.players.length} unique`);
    const nums = new Set(r0.players.map((p) => p.num));
    check('jersey numbers are unique', nums.size === r0.players.length,
      `${nums.size}/${r0.players.length} unique`);
    check('every player has a full ratings block',
      r0.players.every((p) => RATING_KEYS.every((k) => typeof p.ratings[k] === 'number')), '');
    check('every rating is inside the legal band',
      r0.players.every((p) => RATING_KEYS.every((k) => p.ratings[k] >= LO && p.ratings[k] <= HI)), '');

    const league = leagueOveralls();
    const overalls = league.map((t) => t.overall);
    const spread = Math.max(...overalls) - Math.min(...overalls);
    check('teams are not all the same strength', spread >= 6,
      `league overall ${Math.min(...overalls)}–${Math.max(...overalls)}, spread ${spread}`);
    check('every team has at least one star',
      [...Array(32).keys()].every((i) => rosterFor(i).players.some((p) => p.star)), '');
    // Determinism: the same team built twice must be identical.
    const again = rosterFor(0);
    check('rosters are stable across lookups', again.players[3].name.last === r0.players[3].name.last, '');
  }

  // --- holding on to it, and what the computer thinks ---------------------------------------------
  check('good hands hold on to the ball', fumbleChance(rated({ hands: 99 }), 38) < fumbleChance(rated({ hands: 40 }), 38) * 0.7,
    `${fumbleChance(rated({ hands: 40 }), 38).toFixed(3)} -> ${fumbleChance(rated({ hands: 99 }), 38).toFixed(3)}`);
  check('a harder hit is a likelier fumble', fumbleChance(rated(), 45) > fumbleChance(rated(), 28), '');
  check('a tap never is', fumbleChance(rated(), 10) === 0, '');
  check('an agile runner makes more moves', shiftyOf(rated({ agility: 99 })) > shiftyOf(rated({ agility: 40 })), '');
  check('a good tackler goes for more of them', tacklerOf(rated({ tackle: 99 })) > tacklerOf(rated({ tackle: 40 })), '');
  {
    const run = { id: 'r', category: 'run', assign: [] };
    const pass = { id: 'p', category: 'pass', assign: [] };
    const c = createCoach();
    const cold = c.expectPass(0, 10, 3);
    for (let i = 0; i < 8; i++) c.record(0, pass, null, 9);
    check('the computer notices a team that always throws', c.expectPass(0, 10, 3) > cold + 0.1,
      `${cold.toFixed(2)} -> ${c.expectPass(0, 10, 3).toFixed(2)}`);
    const sit = { team: 1, bias: 'BALANCED', toGo: 15, downsLeft: 3, lead: 0, secondsLeft: 300 };
    const d = createCoach();
    for (let i = 0; i < 6; i++) { d.record(1, run, null, 18); d.record(1, pass, null, -2); }
    check('and runs it more when running works', d.passWeight(sit) < createCoach().passWeight(sit), '');
  }

  const passed = results.filter((r) => r.pass).length;
  const out = { pass: passed === results.length, passed, total: results.length, fails: results.filter((r) => !r.pass), results };
  if (!out.pass) console.error('DBG.ratingsTest FAILED', out.fails);
  return out;
}

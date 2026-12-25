import { BALL, FIELD, CATCHUP, FUMBLE } from '../tuning.js';
import { catchBonusOf, throwSpeedOf, accuracyErrorOf, intMultOf, gripOf } from '../data/ratings.js';
import { reachOf } from '../data/bodies.js';
import { cpuCatchBonus } from './settings.js';
import { slickBall, looseBall } from './weather.js';
import { perkCatch, perkFumble, perkPick } from './perks.js';
import { clamp } from '../core/mathx.js';

/**
 * The ball.
 *
 * Three states, and every play outcome is a transition between them:
 *   'carried'  — riding with `carrier`; position is derived, not simulated.
 *   'flight'   — a thrown pass following a parabola toward `targetY`.
 *   'loose'    — a fumble or an incompletion on the turf, recoverable.
 *   'dead'     — whistle blown; nothing can happen to it.
 *
 * Like physics.js and hits.js this file is PURE: it returns events rather than playing sounds
 * or touching the camera, so the whole passing game can be simulated headless by DBG.
 */

export function makeBall() {
  return {
    x: FIELD.WIDTH / 2,
    y: 0,
    z: BALL.CARRY_Z,
    vx: 0,
    vy: 0,
    vz: 0,

    px: FIELD.WIDTH / 2,
    py: 0,
    pz: BALL.CARRY_Z,
    dx: FIELD.WIDTH / 2,
    dy: 0,
    dz: BALL.CARRY_Z,

    state: 'dead',
    carrier: null,
    thrownBy: null,
    intendedFor: null,
    /** Team that owns the ball right now — survives a throw being in the air. */
    team: 0,
    spin: 0,
    flightT: 0,
    looseT: 0,
    lateral: false,
    /** True while a KICKOFF is in the air. See the catch resolution — a kick cannot be picked
     * off by the kicking team; it has to hit the ground and be recovered. */
    isKick: false,
    /** A kick hangs longer than a pass goes: the gravity it is under, or 0 for the usual. */
    pull: 0,
  };
}

export function attachTo(ball, player) {
  ball.state = 'carried';
  ball.carrier = player;
  ball.team = player.team;
  ball.thrownBy = null;
  ball.intendedFor = null;
  // Once somebody has it, it is no longer a kick in the air — the return is a normal live ball.
  ball.isKick = false;
  ball.pull = 0;
  ball.vx = ball.vy = ball.vz = 0;
  syncToCarrier(ball);
  ball.px = ball.x;
  ball.py = ball.y;
  ball.pz = ball.z;
}

/** A carried ball has no physics of its own — it hangs off the carrier's hip. */
export function syncToCarrier(ball) {
  const c = ball.carrier;
  if (!c) return;
  const side = c.vx >= 0 ? 1 : -1;
  ball.x = c.x + side * BALL.CARRY_OUT;
  ball.y = c.y - 0.15;
  ball.z = c.z + BALL.CARRY_Z;
}

/**
 * Throw at a moving target.
 *
 * Charge (0..1) selects the HORIZONTAL speed; the arc is whatever falls out of the resulting
 * flight time. A slow ball hangs longer and therefore climbs higher without a second knob to
 * tune, and the two always agree because there is only one of them.
 */
export function throwTo(ball, passer, target, charge, rand = Math.random) {
  // Arm strength moves the ball faster, which also shortens the flight and gives everyone else
  // less time to converge — so throwPower helps twice over, exactly as it should.
  const speed = (BALL.BULLET_SPEED + (BALL.LOB_SPEED - BALL.BULLET_SPEED) * clamp(charge, 0, 1))
    * throwSpeedOf(passer);

  const sx = passer.x;
  const sy = passer.y;
  const sz = passer.z + BALL.RELEASE_Z;

  // Lead the receiver along his ROUTE, not along his current heading.
  //
  // A receiver is a waypoint follower who cuts hard: an out breaks sideways, a curl comes back.
  // Extrapolating his velocity in a straight line over a ~1s flight therefore aims at where he
  // would have been if he never made his break — measured at an average of 13 yards away from
  // him, which is why almost every pass used to hit empty grass.
  //
  // Route prediction is bounded (routes end), so unlike the linear version this iteration
  // converges instead of running away.
  let T = clamp(Math.hypot(target.x - sx, target.y - sy) / speed, BALL.MIN_FLIGHT, BALL.MAX_FLIGHT);
  for (let i = 0; i < 3; i++) {
    const p = predictAlongRoute(target, T);
    T = clamp(Math.hypot(p.x - sx, p.y - sy) / speed, BALL.MIN_FLIGHT, BALL.MAX_FLIGHT);
  }
  const aim = predictAlongRoute(target, T * BALL.LEAD_SCALE);

  // ACCURACY. A miss is not a special case with its own rule — it is the aim point moving.
  // A low-accuracy passer throws to a spot a couple of yards off the receiver, and whether that
  // becomes a contested ball, an incompletion or an interception falls out of the geometry from
  // there. This is the passing rating you actually feel.
  //
  // Error grows with distance, because a placement error is really an ANGLE error: the same
  // wrist twitch misses by inches at five yards and by a body width at thirty.
  const err = accuracyErrorOf(passer) * clamp(T / 0.9, 0.5, 2.2);
  const ang = rand() * Math.PI * 2;
  const mag = err * (rand() * 0.6 + 0.4);

  // Clamp the aim point into the field, or a receiver sprinting at the boundary drags the
  // throw out of bounds or through the back of the endzone.
  const aimX = clamp(aim.x + Math.cos(ang) * mag, 1, FIELD.WIDTH - 1);
  const aimY = clamp(aim.y + Math.sin(ang) * mag, FIELD.Y_MIN + 1, FIELD.Y_MAX - 1);

  const dx = aimX - sx;
  const dy = aimY - sy;

  ball.state = 'flight';
  ball.carrier = null;
  ball.thrownBy = passer;
  ball.lateral = false;
  ball.intendedFor = target;
  ball.team = passer.team;
  ball.x = sx;
  ball.y = sy;
  ball.z = sz;
  ball.px = sx;
  ball.py = sy;
  ball.pz = sz;
  ball.flightT = 0;
  // Remembered so the ball can't be caught before it has cleared the passer — see RELEASE_CLEAR.
  ball.originX = sx;
  ball.originY = sy;

  ball.vx = dx / T;
  ball.vy = dy / T;
  // Land at catch height, having travelled for exactly T.
  const zEnd = 1.6;
  ball.vz = (zEnd - sz) / T + (BALL.GRAVITY * T) / 2;
  return T;
}

/**
 * Where a receiver will be in `T` seconds, walking his remaining route waypoints at his
 * current speed. Falls back to straight-line extrapolation for anyone without a route
 * (a scrambling back, a defender).
 */
export function predictAlongRoute(target, T) {
  const speed = Math.max(5, Math.hypot(target.vx, target.vy));
  const route = target.route;
  if (!route || route.length === 0 || target.routeStep >= route.length) {
    return { x: target.x + target.vx * T, y: target.y + target.vy * T };
  }

  let x = target.x;
  let y = target.y;
  let left = T;
  for (let i = target.routeStep; i < route.length && left > 0; i++) {
    const wp = route[i];
    const d = Math.hypot(wp.x - x, wp.y - y);
    const leg = d / speed;
    if (leg >= left) {
      const f = leg > 0 ? left / leg : 0;
      return { x: x + (wp.x - x) * f, y: y + (wp.y - y) * f };
    }
    x = wp.x;
    y = wp.y;
    left -= leg;
  }
  // Past the last waypoint receivers keep working upfield — routePad does the same.
  return { x, y: y + speed * left };
}

/**
 * Where a ball in flight will come down to catchable height. Both receivers and defenders
 * break on THIS rather than on the ball's current position, so they converge on the catch
 * instead of trailing the ball through the air.
 */
export function landingSpot(ball) {
  if (ball.state !== 'flight') return { x: ball.x, y: ball.y, t: 0 };
  const g = ball.pull || BALL.GRAVITY;
  const zTarget = 1.6;
  // z(t) = z0 + vz t - g t^2 / 2  =>  solve for the descending root at catch height.
  const a = -g / 2;
  const b = ball.vz;
  const c = ball.z - zTarget;
  const disc = b * b - 4 * a * c;
  let t = 0;
  if (disc >= 0) {
    const r = Math.sqrt(disc);
    const t1 = (-b + r) / (2 * a);
    const t2 = (-b - r) / (2 * a);
    t = Math.max(t1, t2); // the later (descending) crossing
  }
  if (!(t > 0)) t = 0;
  return { x: ball.x + ball.vx * t, y: ball.y + ball.vy * t, t };
}

/**
 * Solve for when a ball leaving (sx, sy) at `speed` meets a receiver moving at constant
 * velocity — the classic intercept problem:
 *
 *   |R + V·T| = speed·T      ->      (V·V - speed²)T² + 2(R·V)T + R·R = 0
 *
 * This has to be solved, not iterated. Guessing T from the current distance and re-aiming
 * DIVERGES whenever the receiver's speed is a meaningful fraction of the ball's: at lob speed
 * each pass pushed the aim point further downfield, and every lob sailed 40+ yards over
 * everyone's head.
 */
function interceptTime(sx, sy, target, speed) {
  const rx = target.x - sx;
  const ry = target.y - sy;
  const vx = target.vx;
  const vy = target.vy;

  const a = vx * vx + vy * vy - speed * speed;
  const b = 2 * (rx * vx + ry * vy);
  const c = rx * rx + ry * ry;

  let T;
  if (Math.abs(a) < 1e-6) {
    // Receiver moving exactly at ball speed — linear case.
    T = Math.abs(b) < 1e-6 ? BALL.MIN_FLIGHT : -c / b;
  } else {
    const disc = b * b - 4 * a * c;
    if (disc < 0) {
      // Uncatchable (receiver outrunning the throw): aim at where they are now.
      T = Math.hypot(rx, ry) / speed;
    } else {
      const root = Math.sqrt(disc);
      const t1 = (-b + root) / (2 * a);
      const t2 = (-b - root) / (2 * a);
      const valid = [t1, t2].filter((t) => t > 0);
      T = valid.length ? Math.min(...valid) : Math.hypot(rx, ry) / speed;
    }
  }
  return clamp(T, BALL.MIN_FLIGHT, BALL.MAX_FLIGHT);
}

/**
 * A pitch: a flat, fast lateral to a man in stride. Deliberately NOT throwTo — a pitch is a
 * short backwards toss, not a led downfield pass, and it stays live if it hits the ground.
 */
export function pitchTo(ball, passer, target) {
  const sx = passer.x;
  const sy = passer.y;
  const sz = passer.z + BALL.CARRY_Z;

  // Lead him just enough to arrive in stride.
  const aimX = target.x + target.vx * 0.22;
  const aimY = target.y + target.vy * 0.22;
  const dx = aimX - sx;
  const dy = aimY - sy;
  const T = Math.max(0.12, Math.hypot(dx, dy) / BALL.PITCH_SPEED);

  ball.state = 'flight';
  ball.carrier = null;
  ball.thrownBy = passer;
  ball.lateral = false;
  ball.intendedFor = target;
  ball.team = passer.team;
  ball.lateral = true;
  ball.x = sx;
  ball.y = sy;
  ball.z = sz;
  ball.px = sx;
  ball.py = sy;
  ball.pz = sz;
  ball.flightT = 0;
  ball.originX = sx;
  ball.originY = sy;

  ball.vx = dx / T;
  ball.vy = dy / T;
  ball.vz = (1.3 - sz) / T + (BALL.GRAVITY * T) / 2;
  return T;
}

/** Knock the ball free. Fumbles and incompletions both land here. */
export function shakeLoose(ball, fromX, fromY, fromZ, vx, vy, vz) {
  ball.state = 'loose';
  ball.carrier = null;
  ball.intendedFor = null;
  ball.x = fromX;
  ball.y = fromY;
  ball.z = Math.max(0, fromZ);
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
  ball.looseT = 0;
  ball.isKick = false;
  ball.pull = 0;
}

export function killBall(ball) {
  ball.state = 'dead';
  ball.carrier = null;
  ball.intendedFor = null;
  ball.isKick = false;
  ball.pull = 0;
  ball.vx = ball.vy = ball.vz = 0;
}

/**
 * Advance the ball and resolve catches. Returns events:
 *   { type:'catch'|'intercept'|'incomplete'|'drop'|'recover', by, ... }
 */
export function updateBall(ball, dt, players, rand, events) {
  ball.px = ball.x;
  ball.py = ball.y;
  ball.pz = ball.z;

  switch (ball.state) {
    case 'carried':
      syncToCarrier(ball);
      break;

    case 'flight': {
      ball.flightT += dt;
      ball.spin += dt * 22;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.vz -= (ball.pull || BALL.GRAVITY) * dt;
      ball.z += ball.vz * dt;

      const caught = tryCatch(ball, players, rand, events);
      if (caught) break;

      if (ball.z <= 0) {
        ball.z = 0;
        if (ball.lateral) {
          // A PITCH IS A LATERAL. On the ground it stays live — that risk is the whole reason
          // pitching is a decision and not a free extra option.
          events.push({ type: 'pitchloose', x: ball.x, y: ball.y });
          shakeLoose(ball, ball.x, ball.y, 0.3, ball.vx * 0.35, ball.vy * 0.35, 3.5);
        } else {
          events.push({ type: 'incomplete', x: ball.x, y: ball.y });
          killBall(ball);
        }
      }
      break;
    }

    case 'loose': {
      ball.looseT += dt;
      ball.spin += dt * 14;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.vz -= BALL.GRAVITY * dt;
      ball.z += ball.vz * dt;

      if (ball.z <= 0) {
        ball.z = 0;
        if (ball.vz < -3) {
          ball.vz = -ball.vz * BALL.LOOSE_BOUNCE;
          // A loose football bounces unpredictably — that's half the fun of a fumble.
          ball.vx += (rand() * 2 - 1) * 3.5;
          ball.vy += (rand() * 2 - 1) * 3.5;
        } else {
          ball.vz = 0;
        }
        const drag = BALL.LOOSE_FRICTION * dt;
        const sp = Math.hypot(ball.vx, ball.vy);
        if (sp > 0.01) {
          const ns = Math.max(0, sp - drag);
          ball.vx = (ball.vx / sp) * ns;
          ball.vy = (ball.vy / sp) * ns;
        }
      }

      if (ball.looseT > BALL.LOOSE_LIVE_DELAY) tryRecover(ball, players, events);
      break;
    }
  }

  ball.x = clamp(ball.x, -2, FIELD.WIDTH + 2);
  ball.y = clamp(ball.y, FIELD.Y_MIN, FIELD.Y_MAX);
}

/**
 * Catch resolution for a ball in flight.
 *
 * Defenders get first refusal deliberately: if a defender is in position they either pick it or
 * break it up, which is what makes throwing into coverage a real decision rather than a free
 * completion with extra steps.
 */
function tryCatch(ball, players, rand, events) {
  // Still in the passer's hands as far as the rules are concerned.
  // A pitch is short by nature, so it clears far sooner than a downfield throw.
  const clear = ball.lateral ? BALL.PITCH_CLEAR : BALL.RELEASE_CLEAR;
  if (Math.hypot(ball.x - ball.originX, ball.y - ball.originY) < clear) return false;

  let best = null;
  let bestD = Infinity;

  for (const p of players) {
    if (p.state === 'down' || p.state === 'getup') continue;
    // The passer can't catch his own throw.
    if (p === ball.thrownBy) continue;
    // Only ELIGIBLE receivers can catch a pass from their own team. Without this an offensive
    // lineman standing two yards in front of the quarterback catches the ball almost the
    // instant it leaves his hand, and no pass ever reaches a receiver. Defenders are always
    // eligible — anyone can pick one off.
    if (p.team === ball.team && !p.eligible) continue;
    // A KICKOFF CANNOT BE INTERCEPTED. The coverage team running under the ball is not making a
    // play on it in the air — a kick belongs to the receiving team until it touches the ground,
    // and only then can it be recovered. Without this, a cover man drifting through the catch
    // radius "picks off" the kickoff, which is neither a real rule nor a fun one.
    if (ball.isKick && p.team !== ball.team) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    // The man it was thrown to is reaching for it with both hands. The man beside him has to be on it.
    if (d > (p.team === ball.team || ball.isKick ? BALL.CATCH_RADIUS : BALL.DEFEND_RADIUS)) continue;
    // A TALL PLAYER REACHES HIGHER. One constant for everybody gave a 6-5 receiver and a 5-8 one
    // identical range on a jump ball, which made height decoration.
    if (ball.z > p.z + reachOf(p, BALL.CATCH_Z) || ball.z < p.z - 0.4) continue;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (!best) return false;

  const onOffense = best.team === ball.team;

  if (!onOffense) {
    // Defender in position: interception or a break-up.
    // AWARENESS turns a ball a defender got to into a ball he actually caught.
    if (rand() < BALL.INT_BASE * intMultOf(best) * perkPick(best.team)) {
      attachTo(ball, best);
      events.push({ type: 'intercept', by: best, x: ball.x, y: ball.y });
    } else {
      events.push({ type: 'incomplete', x: ball.x, y: ball.y, brokenUpBy: best });
      killBall(ball);
    }
    return true;
  }

  // Receiver: contested catches are much harder.
  let contested = false;
  for (const p of players) {
    if (p.team === ball.team) continue;
    if (p.state === 'down' || p.state === 'getup') continue;
    if (Math.hypot(p.x - ball.x, p.y - ball.y) < BALL.CONTEST_RADIUS) {
      contested = true;
      break;
    }
  }

  // Deep balls are harder than short ones: the longer it hangs, the more time everyone has to
  // converge. Without this every bomb was as automatic as a checkdown, and with 30-yard first
  // downs that meant nearly every completion went the distance.
  const depthPenalty = ball.flightT * BALL.CATCH_DEPTH_PENALTY;
  // HANDS. A sure-handed receiver hangs on to balls a bad one puts on the turf, and the Glue
  // Hands trait is worth most exactly where it should be — in traffic.
  //
  // DIFFICULTY only touches the COMPUTER's hands (`e.cpu`, set in the drive loop). On ROOKIE the
  // opposition drops more; on BLITZ they hang on to things they should not. The player's own
  // catch chance is the same on every setting — a difficulty slider that quietly made you worse
  // would be lying about what it does.
  const chance = clamp(
    (contested ? BALL.CATCH_CONTESTED : BALL.CATCH_BASE) - depthPenalty + catchBonusOf(best, contested)
      + (best.cpu ? cpuCatchBonus() : 0) + CATCHUP.CATCH * (best.catchUp || 0) + perkCatch(best.team) - slickBall(),
    0.08, 0.99
  );
  // A kick has been hanging up there for two seconds and he has nothing else to do. Dropping one is an event.
  if (rand() < (ball.isKick ? contested ? BALL.KICK_CATCH[1] : BALL.KICK_CATCH[0] : chance)) {
    attachTo(ball, best);
    events.push({ type: 'catch', by: best, x: ball.x, y: ball.y, contested });
  } else if (ball.lateral) {
    // A MUFFED PITCH IS STILL LIVE. Killing it here made a dropped lateral behave like an
    // incomplete pass, which is both wrong and removes the risk that makes pitching a decision.
    events.push({ type: 'pitchloose', by: best, x: ball.x, y: ball.y, muffed: true });
    shakeLoose(ball, ball.x, ball.y, 0.4, ball.vx * 0.3, ball.vy * 0.3, 4);
  } else {
    events.push({ type: 'drop', by: best, x: ball.x, y: ball.y, contested });
    killBall(ball);
  }
  return true;
}

/**
 * The chance a hit of this force jars it loose from this man. A curve rather than a threshold, so
 * an ordinary good tackle is always a small worry and a monster hit is close to a coin toss.
 */
export function fumbleChance(victim, force) {
  if (force < FUMBLE.FROM) return 0;
  const reaching = victim.wasDiving ? FUMBLE.DIVE_REACH : 1;
  return clamp((FUMBLE.BASE + (force - FUMBLE.FROM) * FUMBLE.PER_FORCE) * gripOf(victim) * reaching * looseBall() * perkFumble(victim.team), 0, FUMBLE.MAX);
}

/**
 * Anyone can fall on a loose ball — and the NEAREST man gets it. It used to be the first one in the
 * list, and the offense is first in the list, so a fumble with one of each on it always went back.
 */
function tryRecover(ball, players, events) {
  let best = null;
  let bd = FUMBLE.RECOVER_RADIUS;
  for (const p of players) {
    if (p.state === 'down' || p.state === 'getup') continue;
    if (ball.z > p.z + reachOf(p, BALL.CATCH_Z)) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bd) { bd = d; best = p; }
  }
  if (!best) return false;
  attachTo(ball, best);
  events.push({ type: 'recover', by: best, x: ball.x, y: ball.y });
  return true;
}

export function syncBallDraw(ball, alpha) {
  ball.dx = ball.px + (ball.x - ball.px) * alpha;
  ball.dy = ball.py + (ball.y - ball.py) * alpha;
  ball.dz = ball.pz + (ball.z - ball.pz) * alpha;
}

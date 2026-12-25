import { MOVE, TURBO, MOVES, HIT, FIELD, FIRE } from '../tuning.js';
import { clamp, angleDiff } from '../core/mathx.js';
import { turboDrainScale, frictionScale } from './settings.js';
import { footing, cutting } from './weather.js';
import { perkDrain } from './perks.js';

/**
 * Movement, turbo, and integration.
 *
 * This file is PURE — it plays no sound, touches no canvas, and reads no globals. That is what
 * lets DBG.feel() re-run the exact same code headless and get identical numbers. Anything that
 * needs to make noise (turbo engaging, a body landing) raises a flag on the entity for the
 * caller to consume.
 *
 * Angle convention: 0 radians points straight downfield (+y). Angles are atan2(x, y), not the
 * usual atan2(y, x), so that "0 = downfield" holds everywhere.
 */

/** Turbo meter: drain while held, refill after a delay. Returns nothing; mutates `e`. */
function updateTurbo(e, pad, dt) {
  const wasActive = e.turboActive;
  const floor = e.turboActive ? 0 : TURBO.MIN_TO_ENGAGE;
  const wants = pad.turbo && e.turbo > floor && e.state === 'run';

  if (wants) {
    // A player on fire burns turbo far slower — that near-permanent sprint is most of what
    // makes being lit feel like a different game.
    // `turboDrainMult` is the Wheels trait; stamina drives the meter SIZE and refill rate
    // instead, so a high-stamina player gets more sprint AND gets it back sooner. Both default
    // to neutral when an entity has no ratings, which keeps DBG.feel() baselines stable.
    // INFINITE TURBO scales this to zero — the one hook for that mutator.
    e.turbo -= TURBO.DRAIN * (e.onFire ? FIRE.TURBO_DRAIN : 1) * (e.turboDrainMult ?? 1) * turboDrainScale() * perkDrain(e.team) * dt;
    e.turboLock = TURBO.REFILL_DELAY;
  } else if (e.turboLock > 0) {
    e.turboLock -= dt;
  } else if (!e.gassed) {
    // GASSED PLAYERS GET NOTHING BACK. Run the meter all the way to empty and that is the end
    // of your sprint for this play — it only comes back at the whistle.
    //
    // This is what turns turbo from a button you mash into a resource you spend. With a mid-play
    // refill, holding it, releasing for the refill delay, and holding it again was strictly
    // better than pacing yourself, so there was never a reason not to. Now emptying it has a
    // consequence you have to live with for the rest of the down.
    e.turbo += TURBO.REFILL * (e.turboRefillMult ?? 1) * dt;
  }

  e.turbo = clamp(e.turbo, 0, e.turboMax ?? TURBO.MAX);
  // Hitting empty is the trigger, and it latches until the next snap clears it (resetPlayer).
  if (e.turbo <= 0) e.gassed = true;
  e.turboActive = wants && e.turbo > 0;
  e.turboJustEngaged = e.turboActive && !wasActive;
}

/** Steering + acceleration for a player under control. */
function steer(e, pad, dt) {
  const airborne = e.z > 0.05;
  const maxSpeed = (e.turboActive ? MOVE.SPEED_TURBO : MOVE.SPEED_BASE) * e.speedMult * (e.slow ?? 1);

  if (pad.mag > MOVE.DEADZONE) {
    const desired = Math.atan2(pad.moveX, pad.moveY);
    // Below a crawl there is no meaningful heading, so snap to the stick instead of
    // spinning through a turn from a stale angle.
    const cur = e.speed > 0.35 ? Math.atan2(e.vx, e.vy) : desired;

    let turnRate =
      MOVE.TURN_RATE * e.turnMult * cutting() * (1 - MOVE.TURN_SPEED_PENALTY * clamp(e.speed / MOVE.SPEED_TURBO, 0, 1));
    if (airborne) turnRate *= MOVE.AIR_CONTROL;

    const diff = angleDiff(cur, desired);
    const maxTurn = turnRate * dt;
    const applied = clamp(diff, -maxTurn, maxTurn);
    const heading = cur + applied;

    // How far off the desired heading we still are, 0 (straight) to 1 (full reversal).
    const turnFrac = Math.abs(diff) / Math.PI;
    let accel = MOVE.ACCEL * e.accelMult * (e.onFire ? FIRE.ACCEL : 1) * (1 - MOVE.TURN_ACCEL_PENALTY * turnFrac);
    if (airborne) accel *= MOVE.AIR_ACCEL;

    const target = maxSpeed * pad.mag;
    let sp = e.speed;
    if (sp < target) sp = Math.min(target, sp + accel * dt);
    else sp = Math.max(target, sp - MOVE.DECEL * dt);

    // Speed lost to the turn itself, per radian actually turned.
    sp = Math.max(0, sp - Math.abs(applied) * MOVE.TURN_BLEED);

    e.speed = sp;
    e.facing = heading;
    e.vx = Math.sin(heading) * sp;
    e.vy = Math.cos(heading) * sp;
  } else {
    // ICE RINK scales friction down, and so does a wet or a snowy field.
    const decel = (airborne ? MOVE.FRICTION * MOVE.AIR_ACCEL : MOVE.FRICTION) * frictionScale() * footing();
    const sp = Math.max(0, e.speed - decel * dt);
    e.speed = sp;
    if (sp > 0) {
      e.vx = Math.sin(e.facing) * sp;
      e.vy = Math.cos(e.facing) * sp;
    } else {
      e.vx = 0;
      e.vy = 0;
    }
  }
}

/** Juke: an instant lateral burst off the current heading. Costs turbo, has a cooldown. */
function tryJuke(e, pad) {
  if (e.jukeCd > 0 || e.state !== 'run' || e.z > 0.05) return false;
  if (e.turbo < MOVES.JUKE_COST) return false;

  // Juke toward whichever side the stick is leaning, relative to where you're heading.
  const stick = Math.atan2(pad.moveX, pad.moveY);
  const rel = angleDiff(e.facing, stick);
  const dir = Math.abs(rel) < 0.15 ? (e.jukeFlip = -(e.jukeFlip || 1)) : Math.sign(rel) || 1;

  const lateral = e.facing + (Math.PI / 2) * dir;
  e.vx += Math.sin(lateral) * MOVES.JUKE_IMPULSE;
  e.vy += Math.cos(lateral) * MOVES.JUKE_IMPULSE;
  e.speed = Math.hypot(e.vx, e.vy);
  e.facing = Math.atan2(e.vx, e.vy);

  e.turbo = Math.max(0, e.turbo - MOVES.JUKE_COST);
  e.turboLock = TURBO.REFILL_DELAY;
  e.jukeCd = MOVES.JUKE_COOLDOWN;
  e.jukeFx = 0.2;
  return true;
}

/**
 * Spin: commit to a rotation that carries you through contact.
 *
 * The tackle break itself lives in hits.js — this only sets up the state. Requires a minimum
 * speed so it can't be used as a standing immunity button, and costs more turbo than anything
 * else because shrugging a tackle is the strongest thing a ball carrier can do.
 */
function trySpin(e, pad) {
  if (e.spinCd > 0 || e.state !== 'run' || e.z > 0.05) return false;
  if (e.turbo < MOVES.SPIN_COST) return false;
  if (e.speed < MOVES.SPIN_MIN_SPEED) return false;

  // Spin toward whichever side the stick is leaning; alternate if it's centred.
  const stick = Math.atan2(pad.moveX, pad.moveY);
  const rel = angleDiff(e.facing, stick);
  e.spinDir = Math.abs(rel) < 0.12 ? (e.spinFlip = -(e.spinFlip || 1)) : Math.sign(rel) || 1;

  e.state = 'spin';
  e.stateT = 0;
  e.spinT = MOVES.SPIN_TIME;
  e.spinCd = MOVES.SPIN_COOLDOWN;
  e.spinPhase = 0;
  e.spinBreaks = 0;
  e.spinJustStarted = true;

  e.speed *= MOVES.SPIN_SPEED_KEEP;
  e.turbo = Math.max(0, e.turbo - MOVES.SPIN_COST);
  e.turboLock = TURBO.REFILL_DELAY;
  return true;
}

/** Dive: commit forward at high speed with no steering, and eat a getup if you whiff. */
function tryDive(e) {
  if (e.diveCd > 0 || e.state !== 'run') return false;
  e.state = 'dive';
  e.stateT = 0;
  e.diveT = MOVES.DIVE_TIME;
  e.diveCd = MOVES.DIVE_COOLDOWN;
  e.speed = MOVES.DIVE_SPEED;
  e.vx = Math.sin(e.facing) * MOVES.DIVE_SPEED;
  e.vy = Math.cos(e.facing) * MOVES.DIVE_SPEED;
  e.vz = Math.sqrt(2 * MOVE.GRAVITY * MOVES.DIVE_Z);
  return true;
}

/** Advance one entity by exactly `dt`. `pad` is an abstract action set, never raw keys. */
export function updatePlayer(e, pad, dt) {
  e.stateT += dt;
  e.spinJustStarted = false;
  if (e.jukeCd > 0) e.jukeCd -= dt;
  if (e.diveCd > 0) e.diveCd -= dt;
  if (e.spinCd > 0) e.spinCd -= dt;
  if (e.jukeFx > 0) e.jukeFx -= dt;
  if (e.hitFlash > 0) e.hitFlash -= dt;

  // Per-pair contact cooldowns (see HIT.CONTACT_CD).
  if (e.hitCd.size) {
    for (const [id, t] of e.hitCd) {
      const nt = t - dt;
      if (nt <= 0) e.hitCd.delete(id);
      else e.hitCd.set(id, nt);
    }
  }

  updateTurbo(e, pad, dt);

  switch (e.state) {
    case 'run': {
      if (pad.cPressed && trySpin(e, pad)) break;
      if (pad.aPressed) tryJuke(e, pad);
      if (pad.bPressed && tryDive(e)) break;
      steer(e, pad, dt);
      break;
    }
    case 'spin': {
      e.spinT -= dt;
      e.spinPhase += ((Math.PI * 2 * MOVES.SPIN_TURNS) / MOVES.SPIN_TIME) * dt;
      // The heading arcs gently through the spin so it curves around a defender rather than
      // running a straight line with an animation played over it.
      e.facing += ((MOVES.SPIN_CURVE / MOVES.SPIN_TIME) * e.spinDir) * dt;
      e.speed = Math.max(0, e.speed - MOVE.FRICTION * MOVES.SPIN_DRAG * dt);
      e.vx = Math.sin(e.facing) * e.speed;
      e.vy = Math.cos(e.facing) * e.speed;
      if (e.spinT <= 0) {
        // Straight back to running — no getup. That recovery is what you paid the turbo for.
        e.state = 'run';
        e.stateT = 0;
        e.spinPhase = 0;
      }
      break;
    }
    case 'dive': {
      e.diveT -= dt;
      // No steering mid-dive; that commitment is the whole risk of the move.
      e.speed = Math.max(0, e.speed - MOVE.FRICTION * 0.4 * dt);
      e.vx = Math.sin(e.facing) * e.speed;
      e.vy = Math.cos(e.facing) * e.speed;
      if (e.diveT <= 0 && e.z <= 0.05) {
        e.state = 'getup';
        e.stateT = 0;
        e.tumbleDir = 1;
      }
      break;
    }
    case 'down': {
      const f = HIT.DOWN_FRICTION * dt;
      e.speed = Math.max(0, e.speed - f);
      const h = Math.hypot(e.vx, e.vy);
      if (h > 0.001) {
        e.vx = (e.vx / h) * e.speed;
        e.vy = (e.vy / h) * e.speed;
      } else {
        e.vx = e.vy = 0;
      }
      if (e.stateT >= HIT.DOWN_TIME && e.z <= 0.05) {
        e.state = 'getup';
        e.stateT = 0;
      }
      break;
    }
    case 'getup': {
      e.speed = Math.max(0, e.speed - MOVE.FRICTION * dt);
      e.vx = e.vy = 0;
      if (e.stateT >= HIT.GETUP_TIME) {
        e.state = 'run';
        e.stateT = 0;
        e.tumbleDir = 1;
      }
      break;
    }
  }

  integrate(e, dt);
  updateTrail(e, dt);

  // Stride cycles with distance covered, not wall time, so the legs always match the speed.
  if (e.celebrateT > 0) e.celebrateT -= dt;
  if (e.onFire) e.fireT += dt;

  e.animT += e.speed * dt * 0.42;
}

/** Position, gravity, ground contact, and field bounds. */
export function integrate(e, dt) {
  e.x += e.vx * dt;
  e.y += e.vy * dt;

  e.vz -= MOVE.GRAVITY * dt;
  e.z += e.vz * dt;

  if (e.z <= 0) {
    e.z = 0;
    // A flattened body bounces once; a runner just plants.
    if (e.state === 'down' && e.vz < -4) {
      e.vz = -e.vz * HIT.BOUNCE;
      e.landed = true;
    } else {
      if (e.vz < -4) e.landed = true;
      e.vz = 0;
    }
  }

  // A yard of give past each sideline so bodies knocked out of bounds still read on screen.
  e.x = clamp(e.x, -1.5, FIELD.WIDTH + 1.5);
  e.y = clamp(e.y, FIELD.Y_MIN, FIELD.Y_MAX);
}

/** Afterimages while sprinting. Cosmetic only — never read back into simulation. */
function updateTrail(e, dt) {
  for (let i = e.trail.length - 1; i >= 0; i--) {
    e.trail[i].life -= dt;
    if (e.trail[i].life <= 0) e.trail.splice(i, 1);
  }
  if (!e.turboActive || e.speed < 6) {
    e.trailT = 0;
    return;
  }
  e.trailT -= dt;
  if (e.trailT <= 0) {
    e.trailT = 0.04;
    e.trail.push({ x: e.x, y: e.y, z: e.z, life: 0.2 });
    if (e.trail.length > 8) e.trail.shift();
  }
}

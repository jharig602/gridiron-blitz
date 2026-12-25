import { HIT, TURBO, MOVES, FIRE, CELEB, LATE } from '../tuning.js';
import { hitMultOf, bulldozes } from '../data/ratings.js';
import { clamp } from '../core/mathx.js';
import { hitForceScale } from './settings.js';
import { perkHit } from './perks.js';

/**
 * Contact resolution — Milestone 1 first pass.
 *
 * Like physics.js this is PURE: it mutates entity velocities and states, and RETURNS a list of
 * events. It never shakes the camera, plays a sound, or freezes the clock. The caller decides
 * what a hit sounds and feels like, which keeps DBG.feel() able to run contact headless.
 *
 * Real hit tuning — gang tackles, fumbles, the late-hit window, combo counters — is Milestone 3.
 * What must be right here is the SHAPE: whoever is driving into the collision is the hitter,
 * force scales with closing speed, and the victim leaves the ground.
 *
 * Event: { type:'hit'|'shove', force, x, y, z, hitter, victim, big }
 */
export function resolveContacts(entities, events, opts = {}) {
  const carrier = opts.carrier || null;
  const human = opts.human || null;
  const dt = opts.dt || 0;
  const n = entities.length;
  const reach = HIT.RADIUS * 2;

  /**
   * THE WRAP-UP. Who has hold of the ball carrier, and for how long.
   *
   * Collision-only tackling has a hole in it that shows up as plays that never end: a defender
   * arrives, the hit is a stagger rather than a knockdown, `applyStagger` bleeds BOTH players'
   * speed, and now neither can generate the closing speed for a real hit. They stay locked
   * together at exactly one contact radius apart — measured at a constant 1.7 yards for seconds
   * at a time — until the 12-second stall valve fires.
   *
   * A defender who has hold of you brings you down. That is football, and it is also the thing
   * that makes contact resolve instead of oscillating forever. Sustained contact is a tackle.
   */
  let carrierHeldBy = null;

  for (let i = 0; i < n; i++) {
    const a = entities[i];
    for (let j = i + 1; j < n; j++) {
      const b = entities[j];

      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let dist = Math.hypot(dx, dy);
      if (dist > reach) continue;
      if (Math.abs(a.z - b.z) > HIT.Z_TOLERANCE) continue;

      // Somebody from the other team is touching the ball carrier. Recorded BEFORE any of the
      // early-outs below, because the whole problem is that every one of those paths returns
      // without resolving anything while the two of them stay welded together.
      if (carrier && a.team !== b.team) {
        const other = a === carrier ? b : b === carrier ? a : null;
        if (other && other.state !== 'down' && other.state !== 'getup') {
          if (!carrierHeldBy || Math.hypot(other.x - carrier.x, other.y - carrier.y)
              < Math.hypot(carrierHeldBy.x - carrier.x, carrierHeldBy.y - carrier.y)) {
            carrierHeldBy = other;
          }
        }
      }

      // Two bodies exactly on top of each other have no normal; nudge them apart arbitrarily.
      if (dist < 0.0001) {
        dx = 0.001;
        dy = 0;
        dist = 0.001;
      }
      const nx = dx / dist;
      const ny = dy / dist;

      // TEAMMATES NEVER TACKLE EACH OTHER. They still take up space and push apart, but no hit
      // is generated. Without this, a 7v7 formation is packed tightly enough that linemen and
      // linebackers flatten their own team-mates every step — it produced ~98 hit events per
      // play, and the constant hitstop from it froze a quarter of all live time.
      if (a.team === b.team) {
        separate(a, b, nx, ny, dist, reach);
        continue;
      }

      // A body already on the turf can't be hit again — that's what stops a single collision
      // re-triggering every step and machine-gunning the victim across the field.
      const aOut = a.state === 'down' || a.state === 'getup';
      const bOut = b.state === 'down' || b.state === 'getup';
      if (aOut || bOut) {
        separate(a, b, nx, ny, dist, reach);
        continue;
      }

      // This pair already collided recently. They can still push apart, but no new hit.
      if (a.hitCd.has(b.id)) {
        separate(a, b, nx, ny, dist, reach);
        continue;
      }

      // Who is driving into whom: whoever carries more velocity along the contact normal.
      const aInto = a.vx * nx + a.vy * ny;
      const bInto = -(b.vx * nx + b.vy * ny);
      if (aInto <= 0 && bInto <= 0) {
        separate(a, b, nx, ny, dist, reach);
        continue;
      }

      const closing = Math.max(0, aInto) + Math.max(0, bInto);

      // --- spin resolution, BEFORE hitter/victim arbitration ---------------------------------
      // A spinning ball carrier wins the exchange no matter who happens to be moving faster.
      // Resolving this afterwards silently breaks the move: a spinner at speed is usually the
      // faster body, so arbitration names it the *hitter* and the break never evaluates.
      // Spin beats contact, full stop — that's what the turbo bought.
      const aSpin = a.state === 'spin' && a.spinBreaks < MOVES.SPIN_BREAK_LIMIT;
      const bSpin = b.state === 'spin' && b.spinBreaks < MOVES.SPIN_BREAK_LIMIT;
      if (aSpin !== bSpin) {
        const spinner = aSpin ? a : b;
        const tackler = aSpin ? b : a;
        const spinForce = closing * (tackler.mass / spinner.mass);
        if (spinForce < HIT.MIN_FORCE) {
          separate(a, b, nx, ny, dist, reach);
          continue;
        }
        // applySpinOff wants a normal pointing from the tackler toward the spinner.
        applySpinOff(tackler, spinner, aSpin ? -nx : nx, aSpin ? -ny : ny);
        markContact(a, b);
        separate(a, b, nx, ny, dist, reach);
        events.push({
          type: 'spinoff',
          force: spinForce,
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
          z: Math.max(a.z, b.z) + 0.9,
          hitter: spinner, // the spinner won the exchange
          victim: tackler,
          big: false,
        });
        continue;
      }

      // --- BULLDOZER, also before arbitration -------------------------------------------------
      // "Breaks the first tackle attempt outright." Once per play, and only for the man carrying
      // the football — otherwise a Bulldozer lineman would shrug off the entire pass rush. Same
      // placement reasoning as the spin above: a runner at speed is usually the faster body, so
      // resolving this after arbitration would name him the hitter and the trait would never fire.
      if (carrier && (a === carrier || b === carrier)) {
        const runner = a === carrier ? a : b;
        const tackler = a === carrier ? b : a;
        if (bulldozes(runner) && !runner.bulldozedThisPlay && tackler.team !== runner.team) {
          runner.bulldozedThisPlay = true;
          runner.speed *= 0.88;
          tackler.speed *= 0.3;
          tackler.state = 'down';
          tackler.stateT = 0;
          tackler.tumbleDir = nx >= 0 ? 1 : -1;
          tackler.hitFlash = 0.12;
          tackler.turboActive = false;
          tackler.turboLock = TURBO.REFILL_DELAY;
          markContact(a, b);
          separate(a, b, nx, ny, dist, reach);
          events.push({
            type: 'spinoff',       // reuses the "he shrugged one off" presentation
            force: closing,
            x: (a.x + b.x) / 2,
            y: (a.y + b.y) / 2,
            z: Math.max(a.z, b.z) + 0.9,
            hitter: runner,
            victim: tackler,
            big: false,
            bulldozer: true,
          });
          continue;
        }
      }

      const aIsHitter = aInto >= bInto;
      const hitter = aIsHitter ? a : b;
      const victim = aIsHitter ? b : a;
      // Normal pointing from hitter toward victim — the direction the victim gets sent.
      const kx = aIsHitter ? nx : -nx;
      const ky = aIsHitter ? ny : -ny;

      let force = closing * (hitter.mass / victim.mass);
      if (hitter.turboActive) force *= HIT.KNOCK_TURBO_MULT;
      if (hitter.state === 'dive') force *= MOVES.DIVE_HIT_MULT;
      if (hitter.onFire) force *= FIRE.HIT_MULT;
      // The TACKLE rating, and the Headhunter trait. Strength is already in the mass ratio
      // above — this is specifically how well he brings people down.
      force *= hitMultOf(hitter) * perkHit(hitter.team);

      if (force < HIT.MIN_FORCE) {
        separate(a, b, nx, ny, dist, reach);
        events.push({ type: 'shove', force, x: victim.x, y: victim.y, z: victim.z, hitter, victim, big: false });
        continue;
      }

      // INCIDENTAL CONTACT IS NOT A HIT.
      //
      // Twenty-two bodies in a 7v7 formation are touching constantly — zone defenders dropping
      // through the offensive line, corners running with receivers, blockers riding rushers.
      // Treating all of that as tackling produced ~25 hit events per SECOND, nearly all of them
      // flagged as highlights, which buried the real hits in noise.
      //
      // A collision only counts when it means something:
      //   - somebody involved has the football, or
      //   - a human threw it deliberately.
      // Everything else staggers and stays quiet. (Milestone 3 adds deliberate late hits on
      // players without the ball; those come through the `human` path.)
      //
      // There is deliberately NO "big enough force" escape hatch. AI defenders hold turbo
      // almost permanently, and KNOCK_TURBO_MULT pushes routine closing speeds past any
      // threshold worth setting — a 24-force cutoff still let ~25% of incidental contact
      // through, which is how 68 "highlight" hits a play survived three attempts to fix this.
      const involvesBall = carrier && (hitter === carrier || victim === carrier);
      const deliberate = human && hitter === human;
      if (!involvesBall && !deliberate) {
        applyStagger(hitter, victim, kx, ky);
        markContact(a, b);
        separate(a, b, nx, ny, dist, reach);
        continue;
      }

      const knockdown = force >= HIT.KNOCKDOWN_FORCE;
      if (knockdown) applyHit(hitter, victim, kx, ky, force);
      else applyStagger(hitter, victim, kx, ky);
      markContact(a, b);
      separate(a, b, nx, ny, dist, reach);

      events.push({
        type: 'hit',
        force,
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        z: Math.max(a.z, b.z) + 0.9,
        hitter,
        victim,
        knockdown,
        big: force >= HIT.BIG_FORCE,
        monster: force >= CELEB.MONSTER_FORCE,
      });
    }
  }

  // --- resolve the wrap-up ---------------------------------------------------------------------
  if (carrier) {
    if (carrierHeldBy) {
      carrier.wrapT = (carrier.wrapT || 0) + dt;
      // A spinning carrier is actively breaking free — that is what the move is for, and it
      // already has its own resolution above. Don't let the wrap timer punish him for using it.
      if (carrier.state === 'spin') carrier.wrapT = Math.max(0, carrier.wrapT - dt * 2);

      if (carrier.wrapT >= HIT.WRAP_TIME) {
        carrier.wrapT = 0;
        // A wrap tackle is a controlled bring-down, not a collision: the force is nominal so it
        // never reads as a highlight, and the carrier goes down where he stood rather than being
        // launched. What matters is that the play ENDS.
        const kx = carrier.x - carrierHeldBy.x;
        const ky = carrier.y - carrierHeldBy.y;
        const len = Math.hypot(kx, ky) || 1;
        applyHit(carrierHeldBy, carrier, kx / len, ky / len, HIT.WRAP_FORCE);
        markContact(carrier, carrierHeldBy);
        events.push({
          type: 'hit',
          force: HIT.WRAP_FORCE,
          x: carrier.x,
          y: carrier.y,
          z: carrier.z + 0.9,
          hitter: carrierHeldBy,
          victim: carrier,
          knockdown: true,
          big: false,
          monster: false,
          wrap: true,
        });
      }
    } else {
      // Broken free. Decays rather than resetting, so slipping one arm tackle doesn't wipe the
      // credit a defense has built up by hanging on.
      carrier.wrapT = Math.max(0, (carrier.wrapT || 0) - dt * HIT.WRAP_DECAY);
    }
  }

  return events;
}

/**
 * LATE HITS. The play is over and the ball is dead; this is purely personal.
 *
 * Separate from the live pass because the rules are backwards: the man on the floor is the one you
 * CAN hit, and only somebody who came for it counts (`e.late`), or the ordinary pile around a
 * tackle would be twelve cheap shots a play. One each, and one per victim.
 */
export function resolveLateHits(entities, events, rand = Math.random) {
  for (const h of entities) {
    if (!h.late || h.lateDone) continue;
    if (h.state !== 'dive' && !(h.state === 'run' && h.speed >= LATE.SPEED)) continue;
    let v = null;
    let best = HIT.RADIUS * 2 + LATE.REACH;
    for (const o of entities) {
      if (o.team === h.team || o.lateHitBy) continue;
      const d = Math.hypot(o.x - h.x, o.y - h.y);
      if (d < best && Math.abs(o.z - h.z) < HIT.Z_TOLERANCE + 0.6) { best = d; v = o; }
    }
    if (!v) continue;
    h.lateDone = true;
    v.lateHitBy = h;
    const force = (LATE.FORCE + rand() * LATE.FORCE_JITTER) * hitMultOf(h) * perkHit(h.team);
    const len = Math.hypot(h.vx, h.vy) || 1;
    const kx = h.vx / len;
    const ky = h.vy / len;
    v.vx = kx * LATE.SLIDE;
    v.vy = ky * LATE.SLIDE;
    v.speed = LATE.SLIDE;
    v.vz = LATE.POP * hitForceScale();
    v.state = 'down';
    v.stateT = 0;
    v.tumbleDir = kx >= 0 ? 1 : -1;
    v.hitFlash = 0.12;
    v.lastHitForce = force;
    h.speed *= HIT.HITTER_SLOWDOWN;
    markContact(h, v);
    events.push({ type: 'late', force, x: v.x, y: v.y, z: v.z + 0.6, hitter: h, victim: v, knockdown: true, big: true });
  }
  return events;
}

function applyHit(hitter, victim, kx, ky, force) {
  // ROCKET HITS multiplies the whole knockback. Pillar 2, turned up.
  const launched = force >= HIT.BIG_FORCE;
  const kv = ((HIT.KNOCK_MIN + force * HIT.KNOCK_BASE) / victim.mass) * hitForceScale() * (launched ? HIT.BIG_KNOCK : 1);

  // Knockback REPLACES the victim's velocity rather than adding to it. Adding lets a victim
  // running the same direction keep their momentum, which reads as "nothing happened" — the
  // exact opposite of the point.
  victim.wasDiving = victim.state === 'dive';
  victim.vx = kx * kv;
  victim.vy = ky * kv;
  victim.speed = kv;
  victim.facing = Math.atan2(kx, ky);

  victim.vz = HIT.POP_Z * clamp(force / HIT.POP_REF, 0.45, 2.2) * (launched ? HIT.BIG_POP : 1);
  victim.state = 'down';
  victim.stateT = 0;
  victim.tumbleDir = kx >= 0 ? 1 : -1;
  victim.hitFlash = 0.12;
  victim.lastHitForce = force;
  victim.turboActive = false;
  victim.turboLock = TURBO.REFILL_DELAY;

  // The hitter pays for it too, or turbo would be a free battering ram with no downside.
  hitter.speed *= HIT.HITTER_SLOWDOWN;
  const h = Math.hypot(hitter.vx, hitter.vy);
  if (h > 0.0001) {
    hitter.vx = (hitter.vx / h) * hitter.speed;
    hitter.vy = (hitter.vy / h) * hitter.speed;
  }
  hitter.lastHitForce = force;
}

/** Lock a pair out of generating another hit until the cooldown expires. */
function markContact(a, b) {
  a.hitCd.set(b.id, HIT.CONTACT_CD);
  b.hitCd.set(a.id, HIT.CONTACT_CD);
}

/**
 * A sub-knockdown collision: the victim is shoved and loses speed but stays upright. This is
 * what ordinary line play looks like — an engagement, not a highlight.
 */
function applyStagger(hitter, victim, kx, ky) {
  victim.speed *= HIT.STAGGER_SPEED;
  victim.vx = victim.vx * HIT.STAGGER_SPEED + kx * HIT.STAGGER_PUSH;
  victim.vy = victim.vy * HIT.STAGGER_SPEED + ky * HIT.STAGGER_PUSH;
  victim.speed = Math.hypot(victim.vx, victim.vy);
  hitter.speed *= 0.75;
  const h = Math.hypot(hitter.vx, hitter.vy);
  if (h > 0.0001) {
    hitter.vx = (hitter.vx / h) * hitter.speed;
    hitter.vy = (hitter.vy / h) * hitter.speed;
  }
}

/**
 * The spin tackle-break: the tackler gets thrown clear, the spinner keeps going a little slower.
 *
 * The tackler is flung off to the side rather than straight backwards — being launched along the
 * spinner's rotation is what makes it read as "spun off" instead of "bounced".
 */
function applySpinOff(tackler, spinner, kx, ky) {
  spinner.spinBreaks++;
  spinner.speed = Math.max(0, spinner.speed - MOVES.SPIN_BREAK_COST);
  spinner.vx = Math.sin(spinner.facing) * spinner.speed;
  spinner.vy = Math.cos(spinner.facing) * spinner.speed;
  spinner.hitFlash = 0.1;

  // kx/ky point from tackler to spinner, so negating aims back at the tackler; then rotate that
  // off-line in the direction the spinner is turning.
  const away = Math.atan2(-kx, -ky) + MOVES.SPIN_BREAK_ANGLE * spinner.spinDir;
  tackler.vx = Math.sin(away) * MOVES.SPIN_BREAK_KNOCK;
  tackler.vy = Math.cos(away) * MOVES.SPIN_BREAK_KNOCK;
  tackler.speed = MOVES.SPIN_BREAK_KNOCK;
  tackler.facing = away;
  tackler.vz = MOVES.SPIN_BREAK_POP;
  tackler.state = 'down';
  tackler.stateT = 0;
  tackler.tumbleDir = spinner.spinDir;
  tackler.hitFlash = 0.12;
  tackler.turboActive = false;
  tackler.turboLock = TURBO.REFILL_DELAY;
}

/**
 * Push overlapping bodies apart so they can't sink into each other or re-trigger contact.
 *
 * A body already on the turf is treated as IMMOVABLE. Without that, a runner holding turbo
 * plows a downed player the length of the field — the separation nudge fires every step and
 * accumulates, so knockback distance stops being about the hit at all. You run around a fallen
 * body; the body does not get dragged along.
 */
function separate(a, b, nx, ny, dist, reach) {
  const overlap = reach - dist;
  if (overlap <= 0) return;

  const aFixed = a.state === 'down' || a.state === 'getup';
  const bFixed = b.state === 'down' || b.state === 'getup';

  let aShare;
  let bShare;
  if (aFixed && !bFixed) {
    aShare = 0;
    bShare = overlap;
  } else if (bFixed && !aFixed) {
    aShare = overlap;
    bShare = 0;
  } else {
    const total = a.mass + b.mass;
    aShare = (b.mass / total) * overlap;
    bShare = (a.mass / total) * overlap;
  }

  a.x -= nx * aShare;
  a.y -= ny * aShare;
  b.x += nx * bShare;
  b.y += ny * bShare;
}

import { PLAYAI, BALL, FIELD, MOVE, RULES } from '../tuning.js';
import { clamp } from '../core/mathx.js';
import { blockMultOf, routeSpeedOf } from '../data/ratings.js';
import { routeFor } from './formations.js';
import { perkBlock } from './perks.js';
import { landingSpot, predictAlongRoute } from './ball.js';
import { findLane, carrierMoves, diveTackle, leadFor, witsOf } from './instinct.js';

/**
 * Offensive AI.
 *
 * Every AI player emits an ABSTRACT PAD, exactly like the keyboard does, so AI and humans run
 * through identical physics. Nothing here writes a velocity directly — see core/input.js.
 */

const neutral = () => ({
  moveX: 0,
  moveY: 0,
  mag: 0,
  turbo: false,
  a: false,
  b: false,
  c: false,
  start: false,
  aPressed: false,
  bPressed: false,
  cPressed: false,
  startPressed: false,
});

export function makeBrain() {
  return { pad: neutral(), t: 0, throwAt: 0, decided: false };
}

/** Point a pad at a world position. */
function seek(pad, e, tx, ty, turbo = false) {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.25) {
    pad.moveX = 0;
    pad.moveY = 0;
    pad.mag = 0;
  } else {
    pad.moveX = dx / d;
    pad.moveY = dy / d;
    pad.mag = 1;
  }
  // THE AI KEEPS A RESERVE. Turbo no longer refills once you empty it (see physics.js), and an
  // AI that holds the button permanently gasses itself early, after which it has nothing left
  // for the chase and never gets it back.
  //
  // Humans get no such governor. Spending the whole meter is a decision available to a player
  // and the consequence is the point; the AI just should not do it by accident on every snap.
  pad.turbo = turbo && e.turbo > PLAYAI.TURBO_RESERVE;
  return d;
}

/** Build absolute route waypoints at the snap, from where the receiver actually lined up. */
export function assignRoutes(offense, play) {
  for (const p of offense) {
    if (!p.eligible) continue;
    const name = play.assign[p.slotIdx] || 'go';
    const side = p.homeX < FIELD.WIDTH / 2 ? -1 : 1;
    const rel = routeFor(name, side);
    p.route = rel.map((w) => ({
      x: clamp(p.homeX + w.x, 1.5, FIELD.WIDTH - 1.5),
      y: p.homeY + w.y,
    }));
    p.routeStep = 0;
    p.assignment = 'route';
  }
}

/**
 * Drive one offensive player. `ctx` carries everything the AI is allowed to see.
 * Returns a pad.
 */
export function driveOffense(e, ctx) {
  const { ball, defense, play, game, dt } = ctx;
  const brain = e.ai;
  const pad = brain.pad;
  brain.t += dt;

  if (e.state !== 'run' && e.state !== 'spin') {
    pad.moveX = pad.moveY = 0;
    pad.mag = 0;
    pad.turbo = false;
    return pad;
  }

  pad.aPressed = false;
  pad.bPressed = false;
  pad.cPressed = false;

  // Whoever is carrying the ball stops running their assignment and starts running for yards.
  //
  // The QUARTERBACK is excluded, because he is the ball carrier from the instant of the snap.
  // Routing him here first makes qbPad unreachable — the CPU quarterback would simply tuck it
  // and run on every single play, and no pass would ever be thrown. qbPad decides for itself
  // when to scramble.
  if (ball.state === 'carried' && ball.carrier === e && e.assignment !== 'qb') {
    carryPad(e, pad, defense);
    carrierMoves(e, pad, defense, 1, dt, ctx.rand);
    return pad;
  }

  // They picked it off: forget the route, go tackle him. Without this the offense keeps
  // running its play while the interceptor jogs the other way unopposed.
  if (ball.state === 'carried' && ball.carrier && ball.carrier.team !== e.team) {
    const c = ball.carrier;
    const lead = leadFor(e, c);
    seek(pad, e, c.x + c.vx * lead, c.y + c.vy * lead, true);
    diveTackle(e, pad, c, dt, ctx.rand);
    return pad;
  }

  // Loose ball — everybody wants it.
  if (ball.state === 'loose') {
    seek(pad, e, ball.x, ball.y, true);
    return pad;
  }

  // Ball in the air to ME: abandon the route and go get it. A receiver who runs to the catch
  // point makes slightly-off throws catchable, which is most of what "accurate passing" feels
  // like — chasing the ball's current position instead just trails it the whole way down.
  if (ball.state === 'flight' && ball.intendedFor === e) {
    const spot = landingSpot(ball);
    // He has time to get under a kick, so he does not run past it. Flat out all the way, he did, nearly every time.
    if (ball.isKick) {
      const d = Math.hypot(spot.x - e.x, spot.y - e.y);
      e.slow *= clamp(d / PLAYAI.SETTLE, 0.12, 1);
      seek(pad, e, spot.x, spot.y, d > PLAYAI.SETTLE);
      return pad;
    }
    // The man covering him gets a step for reacting (COVER_SPEED). The man it was thrown to has to have one too.
    e.slow *= PLAYAI.BALL_SPEED;
    seek(pad, e, spot.x, spot.y, true);
    return pad;
  }

  if (game.isKickoff) return leadPad(e, pad, ctx);

  switch (e.assignment) {
    case 'block':
      return blockPad(e, pad, ctx);
    case 'qb':
      return qbPad(e, pad, ctx);
    case 'pitchman':
      return pitchmanPad(e, pad, ctx);
    case 'route':
    default:
      return routePad(e, pad, ctx, play, game);
  }
}

/**
 * The pitch man: stay OUTSIDE and BEHIND the quarterback, matching his speed downfield.
 *
 * That relationship is the whole point of an option — the pitch has to be a backwards toss to
 * a man in stride, so he has to hold his position rather than run a route.
 */
function pitchmanPad(e, pad, ctx) {
  const { ball, play, offense } = ctx;
  const qb = ball.carrier && ball.carrier.role === 'QB' ? ball.carrier : offense.find((p) => p.role === 'QB');
  if (!qb) {
    seek(pad, e, e.x, e.y + 12, true);
    return pad;
  }
  const side = play.optionSide || 1;
  seek(
    pad,
    e,
    clamp(qb.x + side * PLAYAI.PITCH_LATERAL, 2, FIELD.WIDTH - 2),
    qb.y - PLAYAI.PITCH_TRAIL,
    true
  );
  return pad;
}

/** Ball carrier: head for the endzone, but bend away from the nearest threat. */
function carryPad(e, pad, defense) {
  // Read the field first, then worry about whoever got through. See findLane().
  const lane = findLane(e, defense, 1);
  let tx = clamp(e.x + Math.sin(lane) * 14, 1.5, FIELD.WIDTH - 1.5);
  let ty = e.y + Math.cos(lane) * 14;

  let nearest = null;
  let nd = Infinity;
  for (const d of defense) {
    if (d.state === 'down' || d.state === 'getup') continue;
    const dist = Math.hypot(d.x - e.x, d.y - e.y);
    if (dist < nd) {
      nd = dist;
      nearest = d;
    }
  }
  // Evade LATE and shallowly. Bailing sideways as soon as anyone came within 7 yards let the
  // carrier hold every pursuer at arm's length forever — defenders sat at a median of 4 yards
  // and never closed, plays ran past the 12-second stall valve, and games finished near 100
  // points a side. A carrier has to be catchable.
  if (nearest && nd < PLAYAI.EVADE_RANGE) {
    const away = e.x - nearest.x >= 0 ? 1 : -1;
    tx = clamp(e.x + away * PLAYAI.EVADE_SLIDE, 3, FIELD.WIDTH - 3);
    ty = e.y + 11;
  }

  seek(pad, e, tx, ty, true);
  return pad;
}

/**
 * A KICK RETURN, for everybody who is not bringing it back. Until it is caught he sets up his part of the wall. After that
 * he has the man he was given, or else he runs ahead of the returner and takes whoever is in the way. One man used to have
 * nothing to do, and ran to the far end zone to do it.
 */
function leadPad(e, pad, ctx) {
  const { ball, defense, offense } = ctx;
  if (e.blockTarget?.state === 'run') return blockPad(e, pad, ctx);
  const c = ball.state === 'carried' ? ball.carrier : null;
  if (!c) { seek(pad, e, e.homeX, e.homeY, true); return pad; }
  const ax = c.x + Math.sign(e.x - c.x || 1) * 1.8;
  const ay = c.y + 6;
  let best = null;
  let bd = PLAYAI.LEAD_LOOK;
  for (const d of defense) {
    if (d.state !== 'run' || d.freeT > 0 || d.last || d.y < c.y - 1 || offense.some((o) => o.blockTarget === d)) continue;
    const dist = Math.hypot(d.x - ax, d.y - ay);
    if (dist < bd) { bd = dist; best = d; }
  }
  if (best) { e.blockTarget = best; return blockPad(e, pad, ctx); }
  seek(pad, e, clamp(ax, 2, FIELD.WIDTH - 2), Math.min(ay, FIELD.Y_MAX - PLAYAI.BACK_LINE), true);
  return pad;
}

/** Nobody holds a man for ever on a kick. Called once a frame, before `assignBlocks`. */
export function shedBlocks(defense, dt) {
  for (const d of defense) {
    d.freeT = Math.max(0, d.freeT - dt);
    if (d.blockedT > 0) d.blockedT -= dt;
    if (d.blockedT <= 0) { d.heldT = Math.max(0, d.heldT - dt); continue; }
    d.heldT += dt;
    if (d.heldT > RULES.KICK_SHED) { d.heldT = 0; d.freeT = RULES.KICK_FREE; }
  }
}

/**
 * Assign blockers to rushers ONE-TO-ONE, once per frame for the whole line.
 *
 * Letting each blocker independently grab its nearest rusher is what made pass protection
 * useless: two guards would converge on the same defensive lineman while a third rusher ran
 * clean through the gap they just left. Threats are sorted by how close they are to the
 * quarterback, and the most dangerous one gets the nearest free blocker.
 */
export function assignBlocks(offense, defense, protectPoint, returning = false) {
  const blockers = offense.filter((e) => e.assignment === 'block' && e.state === 'run');
  for (const b of blockers) b.blockTarget = null;

  const threats = defense
    .filter((d) => d.state === 'run' && (d.assignment === 'rush' || d.assignment === 'pursue')
      // On a return, a man who has just got loose stays loose, one who has been run past is no threat, and the last
      // two are the runner's to beat.
      && !(returning && (d.freeT > 0 || d.last || d.y < protectPoint.y - 2)))
    .map((d) => ({ d, threat: Math.hypot(d.x - protectPoint.x, d.y - protectPoint.y) }))
    .sort((a, b) => a.threat - b.threat);

  const taken = new Set();
  for (const { d } of threats) {
    let best = null;
    let bestDist = Infinity;
    for (const b of blockers) {
      if (taken.has(b)) continue;
      const dist = Math.hypot(b.x - d.x, b.y - d.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = b;
      }
    }
    if (!best) break;
    taken.add(best);
    best.blockTarget = d;
  }
}

/** Blockers ride the rusher they were assigned, staying between him and the ball. */
function blockPad(e, pad, ctx) {
  const { ball } = ctx;
  const target = e.blockTarget;

  if (!target || target.state !== 'run') {
    // Nobody assigned: hold the pocket in front of the passer.
    seek(pad, e, e.homeX, e.homeY);
    return pad;
  }

  const anchor = ball.carrier || { x: e.homeX, y: e.homeY - 3 };
  const dist = Math.hypot(target.x - e.x, target.y - e.y);

  // Sit on the rusher's path to the ball rather than on the rusher himself — a blocker who
  // chases the man he is blocking gets run around every time.
  const vx = anchor.x - target.x;
  const vy = anchor.y - target.y;
  const vlen = Math.hypot(vx, vy) || 1;
  const tx = target.x + (vx / vlen) * PLAYAI.BLOCK_HOLD;
  const ty = target.y + (vy / vlen) * PLAYAI.BLOCK_HOLD;

  seek(pad, e, tx, ty, dist > PLAYAI.BLOCK_ENGAGE);

  // Engaged: bleed the rusher's speed. A block slows, it does not tackle.
  // `blockScale` lets kickoff coverage through: six wedge blockers applying full pass-protection
  // strength neutralised the entire coverage team, so no return could ever be tackled and every
  // single kickoff ran to the stall valve.
  if (dist < PLAYAI.BLOCK_HOLD * 2.6) {
    // STRENGTH decides how well a blocker actually holds his man.
    const strength = PLAYAI.BLOCK_STRENGTH * (ctx.blockScale ?? 1) * blockMultOf(e) * perkBlock(e.team);
    target.slow = Math.min(target.slow, 1 - strength);
    target.blockedT = 0.12;
  }
  return pad;
}

/** Receivers run their waypoint chain, then keep going in the direction of the last leg. */
function routePad(e, pad, ctx, play, game) {
  // ROUTE RUNNING. A crisp route-runner gets a small speed edge while running his route, which
  // over a break is the difference between separation and a contested ball. Deliberately small:
  // `slow` is a transient per-frame multiplier and this is applied every frame, so even a few
  // percent compounds into real separation by the time the ball arrives.
  e.slow *= routeSpeedOf(e);

  if (!e.route || e.route.length === 0 || e.routeStep >= e.route.length) {
    // On up the field until there is none left, then along the back of the endzone looking for the ball.
    if (e.y < FIELD.Y_MAX - PLAYAI.BACK_LINE) seek(pad, e, e.x, e.y + 15, true);
    else seek(pad, e, e.x + (e.x < FIELD.WIDTH / 2 ? 8 : -8), FIELD.Y_MAX - PLAYAI.BACK_LINE, true);
    return pad;
  }

  // On a run play the back has to get to the mesh point first.
  if (play.kind === 'run' && e.slotIdx === play.handoffTo && ctx.ball.state === 'carried' && ctx.ball.carrier?.role === 'QB') {
    const qb = ctx.ball.carrier;
    seek(pad, e, qb.x + play.runLane * 1.5, qb.y + 1.2, false);
    return pad;
  }

  const wp = e.route[Math.min(e.routeStep, e.route.length - 1)];
  const d = seek(pad, e, wp.x, wp.y, true);
  if (d < 1.6 && e.routeStep < e.route.length - 1) e.routeStep++;
  else if (d < 1.2 && e.routeStep === e.route.length - 1) {
    // THE ROUTE IS OVER, and it has to stay over. He used to turn round as soon as he was a step past the last
    // point and run back to it, over and over, while the throw went where he should have been.
    e.routeStep = e.route.length;
  }
  return pad;
}

/**
 * The CPU quarterback: drop back, hand off on a run, and throw on a pass — sooner if the pocket
 * caves in. Human QBs never reach this; their pad comes from the keyboard.
 */
function qbPad(e, pad, ctx) {
  const { ball, defense, play, offense, rand, dt } = ctx;
  const brain = e.ai;

  if (ball.carrier !== e) {
    // Ball's gone. Get out of the way and block for whoever has it.
    seek(pad, e, e.x, e.y - 2);
    return pad;
  }

  // How much heat is there?
  let pressure = Infinity;
  for (const d of defense) {
    if (d.state === 'down' || d.state === 'getup') continue;
    const dist = Math.hypot(d.x - e.x, d.y - e.y);
    if (dist < pressure) pressure = dist;
  }

  if (play.kind === 'run') {
    // The handoff itself is now automatic (main.js) so it happens identically for a human and
    // the CPU. All the quarterback does here is ride the mesh point.
    //
    // …unless the handoff never happened. Riding a FIXED point means that once he reaches it
    // `seek` zeroes the pad and he simply stands there holding the football until the stall
    // valve fires. If he still has it after the mesh should have cleared, he is a runner.
    if (brain.t > PLAYAI.QB_KEEP_AFTER) return carryPad(e, pad, defense);
    seek(pad, e, e.homeX + play.runLane * 1.2, e.homeY - 1.5);
    return pad;
  }

  if (play.kind === 'option' || play.kind === 'pitch') {
    // Attack the edge. The pitch decision is made in main.js so a human and the CPU face the
    // same choice on the same play.
    //
    // THE TARGET HAS TO STAY AHEAD OF HIM. Aiming at a fixed spot (homeX + side*12, homeY + 3)
    // meant that the moment he arrived, `seek` set mag to 0 and he froze on that yard line —
    // measured standing perfectly still at the same coordinates for seconds with defenders
    // 7 yards away, until the 12-second valve ended it. This was the other half of the long-play
    // problem, and no amount of pursuit tuning would ever have fixed it.
    const side = play.optionSide || 1;
    const edgeX = clamp(e.homeX + side * 12, 3, FIELD.WIDTH - 3);
    // Once he has got to the edge, turn upfield and keep going.
    const reachedEdge = Math.abs(e.x - edgeX) < 2.5;
    if (reachedEdge) return carryPad(e, pad, defense);
    seek(pad, e, edgeX, e.y + 4, true);
    return pad;
  }

  // Pass: drop to depth, and READ.
  //
  // He wants a man properly open to begin with and settles for less every second he stands there,
  // so a good route beats coverage quickly, a covered play makes him hold it, and holding it is
  // what gets him hit. Everything that used to be a dice roll now has a reason on the field.
  const dropTo = e.homeY - PLAYAI.QB_DROP;
  if (!brain.decided) {
    brain.decided = true;
    brain.scram = false;
    // What kind of afternoon it is: he sees each man a little wrong, less so the better he is.
    brain.misread = offense.map(() => (rand() * 2 - 1) * PLAYAI.MISREAD / witsOf(e));
    // Under duress the CPU sometimes FORCES it into coverage. Without this it never throws a
    // pickable ball, and interceptions only ever happen to the player.
    brain.panics = rand() < PLAYAI.QB_FORCE_THROW / witsOf(e);
  }
  if (brain.scram) {
    carryPad(e, pad, defense);
    carrierMoves(e, pad, defense, 1, dt, rand);
    return pad;
  }

  const hot = pressure < PLAYAI.QB_SCRAMBLE_PRESSURE;
  if (brain.t >= PLAYAI.CPU_THROW_MIN || hot) {
    if (hot && brain.panics) {
      const t = pickTarget(e, ctx, true);
      if (t) { ctx.requestThrow(t, 0.1); return pad; }
    }
    const read = readField(e, ctx);
    const want = hot ? PLAYAI.READ_FLOOR
      : Math.max(PLAYAI.READ_FLOOR, PLAYAI.READ_START - PLAYAI.READ_DECAY * (brain.t - PLAYAI.CPU_THROW_MIN));
    if (read && read.score >= want) {
      // Put air under it for a man running free deep; everything else gets there on a rope.
      const loft = read.depth > 18 && read.sep > 3.5 ? 0.6 : read.sep < 3 || hot ? 0.05 : 0.3;
      ctx.requestThrow(read.who, loft);
      return pad;
    }
    if (hot || brain.t > PLAYAI.QB_BAIL) brain.scram = true;
  }

  if (e.y > dropTo + 0.4) seek(pad, e, e.homeX, dropTo);
  else {
    // Slide in the pocket away from the rush.
    const drift = pressure < 6 ? (e.x < FIELD.WIDTH / 2 ? 1 : -1) : 0;
    seek(pad, e, clamp(e.x + drift * 4, 8, FIELD.WIDTH - 8), dropTo);
  }
  return pad;
}

/**
 * Score every eligible receiver on separation and depth, and take the best.
 * When `forced`, separation is ignored — a panicked throw into traffic.
 */
/**
 * The best throw on the field right now, judged on where everybody will be WHEN IT GETS THERE.
 * A man five yards open and running into a safety is covered; one with a corner on his hip who is
 * about to break the other way is not.
 */
export function throwLook(qb, r, defense) {
  const T = clamp(Math.hypot(r.x - qb.x, r.y - qb.y) / BALL.BULLET_SPEED, BALL.MIN_FLIGHT, BALL.MAX_FLIGHT);
  const p = predictAlongRoute(r, T);
  const depth = p.y - qb.y;
  let sep = 12;
  let spare = 9;
  let inLane = false;
  const lx = p.x - qb.x;
  const ly = p.y - qb.y;
  const ll = Math.hypot(lx, ly) || 1;
  for (const d of defense) {
    if (d.state === 'down' || d.state === 'getup') continue;
    sep = Math.min(sep, Math.hypot(d.x + d.vx * T * 0.6 - p.x, d.y + d.vy * T * 0.6 - p.y));
    // How long after the ball he gets there. Below nothing, he is there first.
    const away = Math.max(0, Math.hypot(d.x - p.x, d.y - p.y) - BALL.CATCH_RADIUS);
    spare = Math.min(spare, away / PLAYAI.CLOSING + PLAYAI.BALL_REACT - T);
    const along = ((d.x - qb.x) * lx + (d.y - qb.y) * ly) / ll;
    // Close to the passer it goes over their heads; it is the middle of the throw that gets picked.
    if (along < 5 || along > ll - 2) continue;
    if (Math.abs((d.x - qb.x) * ly - (d.y - qb.y) * lx) / ll < PLAYAI.LANE_BLOCKED) inLane = true;
  }
  return { sep, spare, inLane, depth, T, x: p.x };
}

function readField(qb, ctx) {
  const { offense, defense } = ctx;
  const see = qb.ai.misread;
  let best = null;
  offense.forEach((r, i) => {
    if (!r.eligible || r === qb || r.state === 'down' || r.state === 'getup') return;
    const { sep, inLane, depth, x } = throwLook(qb, r, defense);
    if (depth < 1.5 || x < 1 || x > FIELD.WIDTH - 1) return;
    const score = Math.min(sep, 8) + Math.min(depth, 35) * PLAYAI.DEEP_WORTH - (inLane ? 2.4 : 0) + (see?.[i] || 0);
    if (!best || score > best.score) best = { who: r, score, sep, depth };
  });
  return best;
}

export function pickTarget(qb, ctx, forced = false) {
  const { offense, defense } = ctx;

  if (forced) {
    const open = offense.filter(
      (r) => r.eligible && r !== qb && r.state !== 'down' && r.state !== 'getup' && r.y - qb.y > -2
    );
    if (open.length) return open[Math.floor(ctx.rand() * open.length)];
  }

  let best = null;
  let bestScore = -Infinity;

  for (const r of offense) {
    if (!r.eligible || r === qb) continue;
    if (r.state === 'down' || r.state === 'getup') continue;

    let sep = Infinity;
    for (const d of defense) {
      if (d.state === 'down' || d.state === 'getup') continue;
      sep = Math.min(sep, Math.hypot(d.x - r.x, d.y - r.y));
    }
    const depth = r.y - qb.y;
    if (depth < -2) continue; // never throw backwards

    // Separation dominates; depth is a tiebreak so the CPU doesn't always dump it short.
    const score = sep * 2.2 + depth * 0.5;
    if (score > bestScore) {
      bestScore = score;
      best = r;
    }
  }
  return best;
}

import { PLAYAI, FIELD } from '../tuning.js';
import { clamp } from '../core/mathx.js';
import { landingSpot, predictAlongRoute } from './ball.js';
import { zoneOf } from './formations.js';
import { clearEdges, findLane, carrierMoves, diveTackle, leadFor } from './instinct.js';

/**
 * Defensive AI.
 *
 * Assignments are handed out once at the snap from the called defensive play, then each player
 * runs its own behaviour. The moment the offense has a runner, everything collapses to pursuit —
 * coverage stops mattering once the ball is tucked.
 *
 * Emits abstract pads, same as offense.js and core/input.js.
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

export function makeDefBrain() {
  return { pad: neutral(), t: 0, jitter: 0 };
}

function seek(pad, e, tx, ty, turbo = false, allowReserve = false) {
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
  // The reserve is what the AI will not spend ON POSITIONING. Chasing the ball carrier is
  // allowed to dip into it — that is what the reserve was being saved FOR. Without this split
  // the AI burned its meter drifting into zones and had nothing left when it mattered, and
  // since turbo no longer refills mid-play (physics.js) it never got it back.
  pad.turbo = turbo && (allowReserve || e.turbo > PLAYAI.TURBO_RESERVE);
  return d;
}

/**
 * Hand out assignments from the called defense. `eligibles` is the offense's receiver list in
 * slot order (0 = RB, 1 = left WR, 2 = right WR).
 */
export function assignDefense(defense, defPlay, eligibles, rand) {
  let rushBudget = defPlay.rush ?? 2;

  // Seat index per role, so two players sharing a role take DIFFERENT zone landmarks rather
  // than dropping to the same spot.
  const seat = Object.create(null);
  const nextSeat = (role) => (seat[role] = (seat[role] ?? -1) + 1);

  // The nickel back: one linebacker becomes a fifth defensive back and doubles the primary
  // receiver. Picked before the loop so the budget accounting below sees it coming.
  const nickelBack = defPlay.nickel ? defense.find((d) => d.role === 'LB') : null;
  // The zone blitz drops a lineman into coverage and sends a backer in his place.
  const droppedDL = defPlay.dropDL ? defense.find((d) => d.role === 'DL') : null;

  for (const d of defense) {
    d.coverTarget = null;
    d.rushDelay = 0;
    d.zoneSeat = nextSeat(d.role);
    d.deep = false;
    d.doubling = false;

    if (d.role === 'DL') {
      if (d === droppedDL) {
        // He drops into the vacated hook zone instead of rushing — the whole point of a zone
        // blitz is that the pressure comes from somewhere the offense didn't block.
        d.assignment = 'zone';
        continue;
      }
      d.assignment = 'rush';
      rushBudget--;
      d.rushDelay = PLAYAI.RUSH_DELAY[0] + rand() * (PLAYAI.RUSH_DELAY[1] - PLAYAI.RUSH_DELAY[0]);
      continue;
    }

    if (d.role === 'LB') {
      if (d === nickelBack) {
        // Fifth DB: doubles the primary receiver, playing over the top of the corner.
        d.assignment = 'cover';
        d.coverTarget = eligibles[1] || eligibles[0] || null;
        d.doubling = true;
        continue;
      }
      if (rushBudget > 0) {
        d.assignment = 'rush';
        rushBudget--;
        d.rushDelay = 0.1 + rand() * 0.3;
      } else {
        d.assignment = defPlay.lbZone ? 'zone' : 'cover';
        // A linebacker in man takes the back out of the backfield.
        if (d.assignment === 'cover') d.coverTarget = eligibles[0] || null;
      }
      continue;
    }

    if (d.role === 'CB') {
      const idx = d.covers ?? 1;
      d.assignment = defPlay.cbMan ? 'cover' : 'zone';
      // Keep the target even in zone: a zone corner still passes off and re-attaches to
      // whoever enters his area, and coverPad falls through to zonePad when there's no man.
      d.coverTarget = eligibles[idx] || null;
      continue;
    }

    // Safety. Normally the last line — but if the call still has rushers left over after the
    // linemen and backers, he comes too. That is the only way a five-man rush is reachable with
    // this personnel (two linemen and two backers cap out at four), and it is what makes ALL-OUT
    // BLITZ genuinely all-out: nobody is left over the top, exactly as the card warns.
    if (rushBudget > 0) {
      d.assignment = 'rush';
      rushBudget--;
      d.rushDelay = 0.15 + rand() * 0.25;
      continue;
    }
    d.assignment = 'zone';
    d.deep = true;
  }
}

/**
 * COORDINATED ZONE HAND-OFF. Run once per frame, before anyone moves.
 *
 * Zone defenders picking their own man independently does not work — it is the same failure
 * `assignBlocks` exists to solve on the other side of the ball. Two defenders converge on the
 * same receiver while a third runs free, and anybody whose route stays outside every landmark
 * is covered by nobody at all.
 *
 * That last case was not theoretical: with `lbZone: true` both linebackers dropped to zones,
 * so NOBODY accounted for the back out of the backfield. He ran to the flat untouched on every
 * snap, the CPU quarterback always found him, and a measured game produced 21 completions with
 * zero contested and zero incomplete.
 *
 * So: every eligible receiver is handed to the nearest zone defender who can reach him, most
 * dangerous receiver first, and no defender takes two men.
 */
export function assignZones(defense, eligibles, game, defPlay) {
  const zoners = [];
  for (const d of defense) {
    d.zoneClaim = null;
    if (d.assignment === 'zone' && d.state === 'run') zoners.push(d);
  }
  if (!zoners.length || !eligibles) return;

  // Deepest receiver first: he is the one who hurts you most if he comes free.
  const threats = eligibles
    .filter((r) => r && r.state !== 'down' && r.state !== 'getup')
    .sort((a, b) => b.y - a.y);

  const taken = new Set();
  for (const r of threats) {
    let best = null;
    let bestD = Infinity;
    for (const d of zoners) {
      if (taken.has(d)) continue;
      const spot = zoneOf(defPlay, d.role, d.zoneSeat ?? 0, game.ballX, game.losY);
      // How far this defender's AREA is from the receiver — not how far the defender is, so a
      // man who has drifted still owns his zone.
      const reach = Math.hypot(spot.x - r.x, spot.y - r.y);
      if (reach > PLAYAI.ZONE_CLAIM) continue;
      const dist = Math.hypot(d.x - r.x, d.y - r.y);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
    }
    if (best) {
      taken.add(best);
      best.zoneClaim = r;
    }
  }

  // Anybody still uncovered gets the closest free zone defender regardless of landmark. A
  // receiver running between every zone is exactly the hole this whole function exists to plug.
  for (const r of threats) {
    if ([...taken].some((d) => d.zoneClaim === r)) continue;
    let best = null;
    let bestD = Infinity;
    for (const d of zoners) {
      if (taken.has(d)) continue;
      const dist = Math.hypot(d.x - r.x, d.y - r.y);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
    }
    if (!best) break;
    taken.add(best);
    best.zoneClaim = r;
  }
}

/** Drive one defender. Returns a pad. */
export function driveDefense(e, ctx) {
  const { ball, offense, game, dt, defPlay } = ctx;
  const brain = e.ai;
  const pad = brain.pad;
  brain.t += dt;
  clearEdges(pad);

  if (e.state !== 'run' && e.state !== 'spin') {
    pad.moveX = pad.moveY = 0;
    pad.mag = 0;
    pad.turbo = false;
    return pad;
  }

  // A KICK: everybody goes where it is coming down, each keeping some of his own lane so that it takes more than one move
  // to get past all of them.
  if (ball.state === 'flight' && ball.isKick) {
    const spot = landingSpot(ball);
    seek(pad, e, spot.x + clamp((e.x - spot.x) * PLAYAI.KICK_LANE, -12, 12), spot.y + (e.last ? PLAYAI.KICK_BACK : PLAYAI.KICK_HALO), !e.last);
    return pad;
  }
  // The last two men on a kick do not go looking for him. One missed tackle up front was a touchdown every time.
  if (game.isKickoff && e.last && ball.state === 'carried' && ball.carrier.team !== e.team && ball.carrier.y < e.y) {
    const c = ball.carrier;
    if (Math.hypot(c.x - e.x, c.y - e.y) > PLAYAI.KICK_COMMIT) {
      seek(pad, e, c.x + c.vx * 0.3 + e.last * PLAYAI.KICK_SPLIT, c.y + PLAYAI.KICK_LAST, true, true);
      return pad;
    }
  }

  // Ball in the air: break on WHERE IT WILL COME DOWN, not where it is now. Chasing the ball's
  // current position means trailing it the whole way down and arriving late; playing the
  // landing spot is what puts a defender in position to pick it off or break it up.
  // He has to SEE it first. Knowing where every throw was going the moment it left the hand meant that
  // nobody was ever really open.
  if (ball.state === 'flight' && (ball.lateral || ball.isKick || ball.flightT > PLAYAI.BALL_REACT)) {
    const spot = landingSpot(ball);
    const d = Math.hypot(spot.x - e.x, spot.y - e.y);
    if (d < PLAYAI.BALL_HAWK_RANGE) {
      // THE FIRST TWO GO FOR THE BALL, THE REST GO FOR THE MAN. Everybody breaking on the landing
      // spot meant that a completion had seven defenders flying past it and nobody left to tackle.
      let ahead = 0;
      for (const o of ctx.defense) {
        if (o !== e && o.state === 'run' && Math.hypot(spot.x - o.x, spot.y - o.y) < d) ahead++;
      }
      if (ahead >= PLAYAI.HAWKS && !ball.lateral) {
        seek(pad, e, spot.x, spot.y + 3.2, true);
        return pad;
      }
      // Breaking on the ball is a REACTION, so it gets the same speed edge man coverage gets.
      // Without it a corner who has mirrored his man all the way downfield still arrives at the
      // catch point a step late, which is the difference between a contested throw and a free
      // one — and `contested` in ball.js only triggers inside CONTEST_RADIUS, so a step late is
      // the same as not being there at all.
      if (e.assignment === 'cover') e.slow *= PLAYAI.COVER_SPEED;
      seek(pad, e, spot.x, spot.y, true, true);
      return pad;
    }
  }

  // Loose ball beats every other assignment.
  if (ball.state === 'loose') {
    seek(pad, e, ball.x, ball.y, true);
    return pad;
  }

  // We picked it off — RETURN IT. The offense drives toward +y (see formations.js), so a
  // defender with the ball runs the other way, at -y. Without this branch the interceptor
  // keeps running his coverage or pass-rush assignment, the play never resolves, and it
  // burns until the safety valve fires 20+ seconds later.
  if (ball.state === 'carried' && ball.carrier === e) {
    returnPad(e, pad, offense);
    carrierMoves(e, pad, offense, -1, dt, ctx.rand);
    return pad;
  }

  // A team-mate picked it off — get in front and escort him.
  if (ball.state === 'carried' && ball.carrier && ball.carrier.team === e.team) {
    seek(pad, e, e.x, ball.carrier.y - 6, true);
    return pad;
  }

  // Someone is RUNNING with it — everything becomes pursuit.
  //
  // "Running" is the load-bearing word. This used to fire for any opponent carrying the ball,
  // and a quarterback holding it in the pocket counts as carrying — so on every single dropback
  // all seven defenders abandoned their assignments and charged the passer. Coverage was dead
  // code for 80% of pass-play time (measured: the QB holds it for 12,491 frames a game against
  // 3,079 with the ball in flight), which is exactly why the defense read as an all-out blitz
  // no matter which call was made, and why receivers ran open by twelve yards.
  //
  // A quarterback still behind his line is a PASSER: the rushers are already coming for him
  // (rushPad targets him by name) and everybody else has a man to cover. The moment he crosses
  // the line he is a runner like anyone else, and the whole defense converges.
  if (ball.state === 'carried' && ball.carrier && ball.carrier.team !== e.team) {
    const c = ball.carrier;
    const stillPassing = c.role === 'QB' && c.y < game.losY + PLAYAI.SCRAMBLE_LINE;
    if (!stillPassing || (game.playCall?.kind === 'pass' && comesUp(e, c, ctx))) {
      // CONTAIN. A man still in front of him stays in front of him until he turns up the field: running at
      // where he is only gets you to his hip.
      const front = stillPassing && e.y > c.y + 1 ? game.losY + PLAYAI.CONTAIN : -Infinity;
      pursuePad(e, pad, c, front, c.role === 'QB' && game.playCall?.kind === 'pass');
      diveTackle(e, pad, c, dt, ctx.rand);
      return pad;
    }
  }

  switch (e.assignment) {
    case 'rush':
      return rushPad(e, pad, ctx);
    case 'cover':
      return coverPad(e, pad, ctx);
    case 'zone':
    default:
      return zonePad(e, pad, ctx);
  }
}

/**
 * THE QUARTERBACK HAS LEFT THE POCKET. Everybody used to stay with a receiver until he was past the line, so
 * holding turbo round the end was worth twenty-four yards a time. Now the rush runs to where he is going, and
 * the nearest men underneath leave their own to meet him, which is what makes the throw on the run worth it.
 */
function comesUp(e, qb, { game, defense }) {
  const wide = Math.abs(qb.x - game.ballX) > PLAYAI.POCKET_WIDE;
  const stepping = qb.y > game.losY - PLAYAI.POCKET_FRONT && qb.vy > PLAYAI.POCKET_STEP;
  if (!wide && !stepping) return false;
  if (e.assignment === 'rush') return e.ai.t >= e.rushDelay;
  if (e.deep) return false;
  const mine = Math.hypot(e.x - qb.x, e.y - qb.y);
  let nearer = 0;
  for (const o of defense) {
    if (o !== e && !o.deep && o.assignment !== 'rush' && o.state === 'run' && Math.hypot(o.x - qb.x, o.y - qb.y) < mine) nearer++;
  }
  return nearer < PLAYAI.SPIES;
}

/** Returning an interception: head back the other way, through wherever they are not. */
function returnPad(e, pad, offense) {
  const a = findLane(e, offense, -1);
  seek(pad, e, clamp(e.x + Math.sin(a) * 14, 1.5, FIELD.WIDTH - 1.5), e.y - Math.cos(a) * 14, true, true);
  return pad;
}

/** Pursuit with a lead, so defenders cut off angles instead of chasing hips. */
function pursuePad(e, pad, carrier, front = -Infinity, meet = false) {
  let lead = leadFor(e, carrier);
  // A man in FRONT of a scrambling quarterback goes and meets him. Aiming a chaser's lead ahead of somebody who is
  // coming at you is running away from him, which is what they did, all the way down the field.
  if ((meet || PLAYAI.MEET_ALL) && e.y > carrier.y) lead = Math.min(lead, Math.hypot(carrier.x - e.x, carrier.y - e.y) / PLAYAI.MEETING);
  // `slow` is a transient per-frame speed multiplier, so a value above 1 is a boost. Chasers
  // need one: at identical top speeds a defender behind the carrier can never close the gap.
  e.slow *= PLAYAI.PURSUIT_SPEED;
  seek(pad, e, carrier.x + carrier.vx * lead, Math.max(front, carrier.y + carrier.vy * lead), true, true);
  return pad;
}

function rushPad(e, pad, ctx) {
  const { ball, offense } = ctx;
  const brain = e.ai;

  if (brain.t < e.rushDelay) {
    pad.moveX = pad.moveY = 0;
    pad.mag = 0;
    return pad;
  }

  const qb = ball.carrier || offense.find((p) => p.role === 'QB');
  if (!qb) {
    seek(pad, e, e.homeX, e.homeY - 4, true);
    return pad;
  }
  seek(pad, e, qb.x, qb.y, true);
  // Get there and finish. Half the odds of an open-field tackle: he is in traffic.
  if (ball.carrier === qb) diveTackle(e, pad, qb, ctx.dt * 0.5, ctx.rand);
  return pad;
}

/**
 * Man coverage: cover where the receiver is GOING, using his own route.
 *
 * Trailing his current position means reacting to every break a beat late, and a beat is all a
 * receiver needs — measured separation sat at a median of 5.9 yards, well outside the 2.4-yard
 * contest radius, so essentially no pass was ever contested. Predicting along the route lets a
 * defender jump the break instead of chasing it.
 */
function coverPad(e, pad, ctx) {
  const t = e.coverTarget;
  if (!t || t.state === 'down' || t.state === 'getup') return zonePad(e, pad, ctx);

  const p = predictAlongRoute(t, PLAYAI.COVER_PREDICT);
  // A cover man is REACTING, so give him a small speed edge — same reasoning as pursuit. With
  // identical top speeds a defender who has to mirror a break can never make the ground back
  // up, and every receiver ends up running free.
  e.slow *= PLAYAI.COVER_SPEED;
  // Sit slightly upfield so a go route doesn't simply run past.
  seek(pad, e, p.x, p.y + PLAYAI.COVER_TRAIL, true);
  return pad;
}

/**
 * Zone: drop to your landmark, then jump whatever enters your area.
 *
 * Every zone defender used to share one `ZONE_DEPTH`, so a whole defense dropped to the same
 * line and shuffled sideways together — which covered nothing and looked like nothing. Landmarks
 * now come from the called play (`zoneOf`), so Cover 3 really does have three deep and two
 * underneath while Cover 2 splits the field in half.
 */
function zonePad(e, pad, ctx) {
  const { ball, game, defPlay, offense, eligibles } = ctx;

  const spot = zoneOf(defPlay, e.role, e.zoneSeat ?? 0, game.ballX, game.losY);

  // Who I was handed by assignZones(). A defender parked on a landmark is only guarding grass;
  // the hand-off is what makes zone actually cover somebody.
  const threat = e.zoneClaim;

  if (threat && threat.state !== 'down' && threat.state !== 'getup') {
    const p = predictAlongRoute(threat, PLAYAI.COVER_PREDICT * 0.7);
    // A leash, not a cage. He stays anchored to his area, but ZONE_CLAIM alone was tight enough
    // that a receiver working the edge of the zone stayed permanently just out of reach — which
    // is indistinguishable from not covering him. ZONE_LEASH is deliberately wider than the
    // claim radius so a man he has been handed is always actually reachable.
    const leash = PLAYAI.ZONE_LEASH;
    const tx = clamp(p.x, spot.x - leash, spot.x + leash);
    const ty = clamp(p.y + PLAYAI.COVER_TRAIL, spot.y - leash, spot.y + leash);
    // Reacting to somebody else's route earns the same speed edge man coverage gets.
    e.slow *= PLAYAI.COVER_SPEED;
    seek(pad, e, tx, ty, true);
    return pad;
  }

  // Nobody in the area: hold the landmark, sliding a little toward the ball.
  const qb = ball.carrier || offense.find((p) => p.role === 'QB');
  const bx = qb ? qb.x : FIELD.WIDTH / 2;
  const tx = clamp(spot.x * 0.75 + bx * 0.25, 3, FIELD.WIDTH - 3);
  seek(pad, e, tx, spot.y, Math.abs(e.y - spot.y) > 4);
  return pad;
}

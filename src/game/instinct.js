import { PLAYAI, FIELD, MOVES } from '../tuning.js';
import { angleDiff } from '../core/mathx.js';
import { shiftyOf, tacklerOf } from '../data/ratings.js';
import { cpuWits } from './settings.js';

/**
 * WHAT A FOOTBALL PLAYER DOES WITHOUT BEING TOLD — finding the lane, making the first man miss,
 * leaving his feet to finish a tackle. Used by both sides of the ball, because a safety running back
 * an interception is a ball carrier like any other.
 *
 * Everything here presses BUTTONS on an abstract pad. The AI pays the same turbo, serves the same
 * cooldowns and gets the same getup when it whiffs as the person holding the controller.
 *
 * Difficulty reaches the COMPUTER's men only (`e.cpu`); your own team-mates always play at PRO.
 */
export const witsOf = (e) => (e.cpu ? cpuWits() : 1);

const up = (p) => p.state !== 'down' && p.state !== 'getup';

export function clearEdges(pad) {
  pad.aPressed = false;
  pad.bPressed = false;
  pad.cPressed = false;
}

/**
 * The best heading for a runner going `dir` (+1 or -1 in y): ground gained, less whoever is standing
 * in the way of it. Returns radians off straight ahead.
 */
export function findLane(e, foes, dir) {
  const L = PLAYAI.LANE_LOOK;
  let best = 0;
  let bestScore = -Infinity;
  for (const a of PLAYAI.LANE_FAN) {
    const hx = Math.sin(a);
    const hy = Math.cos(a) * dir;
    let score = Math.cos(a) * L;
    const ex = e.x + hx * L;
    if (ex < 2 || ex > FIELD.WIDTH - 2) score -= 7;
    for (const f of foes) {
      if (!up(f)) continue;
      const dx = f.x + f.vx * 0.2 - e.x;
      const dy = f.y + f.vy * 0.2 - e.y;
      const along = dx * hx + dy * hy;
      if (along < -0.5 || along > L * 1.3) continue;
      const off = Math.abs(dx * hy - dy * hx);
      if (off > PLAYAI.LANE_WIDTH) continue;
      score -= PLAYAI.LANE_FEAR * (1 - off / PLAYAI.LANE_WIDTH) * (1.25 - along / (L * 1.3));
    }
    // Make up your mind: the lane he is already in is worth a little for being the one he is in.
    if (e.ai && e.ai.lane === a) score += 0.8;
    if (score > bestScore) { bestScore = score; best = a; }
  }
  if (e.ai) e.ai.lane = best;
  return best;
}

/** Juke, spin, or go airborne for the line. Presses buttons on `pad`; the move code does the rest. */
export function carrierMoves(e, pad, foes, dir, dt, rand) {
  let near = null;
  let nd = PLAYAI.MOVE_RANGE;
  for (const f of foes) {
    if (!up(f)) continue;
    if ((f.y - e.y) * dir < -0.6) continue;
    const d = Math.hypot(f.x - e.x, f.y - e.y);
    if (d < nd) { nd = d; near = f; }
  }
  if (!near) return;
  const toLine = dir > 0 ? 100 - e.y : e.y;
  if (toLine > 0 && toLine < PLAYAI.GOAL_DIVE) { pad.bPressed = true; return; }
  if (rand() >= PLAYAI.MOVE_ODDS * shiftyOf(e) * witsOf(e) * dt) return;
  // Go the way he is not.
  const away = e.x - near.x >= 0 ? 1 : -1;
  pad.moveX = away * 0.8;
  pad.moveY = 0.6 * dir;
  if (e.turbo > MOVES.SPIN_COST && rand() < PLAYAI.MOVE_SPIN) pad.cPressed = true;
  else pad.aPressed = true;
}

/** Lay out for him, if he is there to be hit. */
export function diveTackle(e, pad, carrier, dt, rand) {
  const d = Math.hypot(carrier.x - e.x, carrier.y - e.y);
  if (d < PLAYAI.DIVE_RANGE[0] || d > PLAYAI.DIVE_RANGE[1] || e.diveCd > 0) return;
  const t = d / MOVES.DIVE_SPEED;
  const want = Math.atan2(carrier.x + carrier.vx * t - e.x, carrier.y + carrier.vy * t - e.y);
  if (Math.abs(angleDiff(e.facing, want)) > PLAYAI.DIVE_AIM) return;
  if (rand() < PLAYAI.DIVE_ODDS * tacklerOf(e) * witsOf(e) * dt) pad.bPressed = true;
}

/** How far ahead of a runner to aim, in seconds of his travel. */
export const leadFor = (e, c) => Math.min(PLAYAI.PURSUIT_LEAD_MAX,
  Math.max(PLAYAI.PURSUIT_LEAD, Math.hypot(c.x - e.x, c.y - e.y) / PLAYAI.PURSUIT_CLOSING));

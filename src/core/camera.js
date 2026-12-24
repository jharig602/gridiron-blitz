import { CAM, VIEW_W, FIELD } from '../tuning.js';
import { clamp, smoothDamp } from './mathx.js';
import { cosmetic } from './rng.js';

/**
 * The behind-and-above downfield camera, and the ONE world-to-screen transform.
 *
 * Pinhole against the ground plane. Depth `d` is yards ahead of the camera:
 *
 *   d  = (y - camY) + BACK
 *   s  = FOCAL / d                        px per yard at that depth
 *   sx = VIEW_W/2 + (x - camX) * s
 *   sy = HORIZON + (HEIGHT * FOCAL) / d - z * s
 *
 * As d grows, sy converges on HORIZON — that is what makes the field run away from you.
 * Players, yard lines, shadows, the ball, and debug hitboxes ALL go through project(), so the
 * perspective can never disagree with itself. Do not hand-roll a second transform.
 */
export function createCamera() {
  const cam = {
    x: FIELD.WIDTH / 2,
    y: 0,
    shakeX: 0,
    shakeY: 0,
    shake: 0,

    _vx: { v: 0 },
    _vy: { v: 0 },

    /**
     * World -> screen. Returns a reused-shape object:
     *   { sx, sy, s, d, visible }
     * `visible` is false when the point is outside the near/far planes; callers should skip
     * drawing rather than trusting sx/sy, which go wild as d approaches zero.
     */
    project(x, y, z = 0) {
      const d = y - cam.y + CAM.BACK;
      if (d < CAM.NEAR || d > CAM.FAR) {
        return { sx: 0, sy: 0, s: 0, d, visible: false };
      }
      const s = CAM.FOCAL / d;
      return {
        sx: VIEW_W / 2 + (x - cam.x) * s,
        sy: CAM.HORIZON + (CAM.HEIGHT * CAM.FOCAL) / d - z * s,
        s,
        d,
        visible: true,
      };
    },

    /** Screen y of the ground plane at a given depth — the yard-line renderer's workhorse. */
    groundY(d) {
      return CAM.HORIZON + (CAM.HEIGHT * CAM.FOCAL) / d;
    },

    /** px per yard at a given depth. */
    scaleAt(d) {
      return CAM.FOCAL / d;
    },

    depthOf(y) {
      return y - cam.y + CAM.BACK;
    },

    /** Follow an entity, with velocity lookahead that grows on turbo. */
    follow(e, dt) {
      const leadT = CAM.LEAD_T * (e.turboActive ? CAM.LEAD_TURBO_MULT : 1);
      // Lead must stay well under BACK or the carrier's depth goes negative and the
      // projection inverts. Cap it explicitly rather than trusting the speed ceiling.
      const leadY = clamp(e.vy * leadT, -CAM.LEAD_MAX, CAM.LEAD_MAX);
      const leadX = clamp(e.vx * CAM.LEAD_T * 0.5, -CAM.LEAD_MAX, CAM.LEAD_MAX);

      const ty = clamp(e.y + leadY, CAM.Y_CLAMP_LO, CAM.Y_CLAMP_HI);
      const tx = clamp(e.x + leadX, CAM.X_CLAMP, FIELD.WIDTH - CAM.X_CLAMP);

      cam.y = smoothDamp(cam.y, ty, cam._vy, CAM.SMOOTH_Y, dt);
      cam.x = smoothDamp(cam.x, tx, cam._vx, CAM.SMOOTH_X, dt);
    },

    /** Snap with no easing — used on reset and by headless sims. */
    snapTo(e) {
      cam.x = clamp(e.x, CAM.X_CLAMP, FIELD.WIDTH - CAM.X_CLAMP);
      cam.y = clamp(e.y, CAM.Y_CLAMP_LO, CAM.Y_CLAMP_HI);
      cam._vx.v = 0;
      cam._vy.v = 0;
      cam.shake = 0;
      cam.shakeX = 0;
      cam.shakeY = 0;
    },

    addShake(amount) {
      cam.shake = Math.min(cam.shake + amount, CAM.SHAKE_MAX);
    },

    updateShake(dt) {
      if (cam.shake <= 0.01) {
        cam.shake = 0;
        cam.shakeX = 0;
        cam.shakeY = 0;
        return;
      }
      cam.shake = Math.max(0, cam.shake - CAM.SHAKE_DECAY * cam.shake * dt - 0.5 * dt);
      cam.shakeX = cosmetic.signed(cam.shake);
      cam.shakeY = cosmetic.signed(cam.shake * 0.7);
    },
  };

  return cam;
}

/** Rough guard so callers can skip work for entities that are nowhere near the frustum. */
export function inViewDepth(d) {
  return d >= CAM.NEAR && d <= CAM.FAR;
}

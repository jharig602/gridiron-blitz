import { clamp, lerp, angleDiff } from '../core/mathx.js';
import { BONES, B } from './mesh.js';
import { rotX, rotY, rotZ, mul3, apply3, applyT3, rotAxis, norm, cross, dot } from './mat.js';
import { HIT, MOVES, MOVE, CELEB, SPRITE } from '../tuning.js';

/**
 * ANIMATION. A pose is WHERE THE HANDS AND FEET ARE, plus how the trunk is held; two-bone IK works
 * out the elbows and knees. That is why a crouch keeps its feet on the turf, a lineman's hand
 * really reaches the ground and a receiver's hands really go to the ball.
 *
 * Cosmetic only. It reads entities and never writes to one: nothing here can move the simulation.
 *
 * Frames: ROOT is on the turf under the man, turned to his heading, x to his right and y ahead.
 * Everything is in model units (a body about 2.03 tall) and scaled to the real man at the end.
 */

// Indices into a pose.
const PEL = 0;      // pelvis position, 3
const PIT = 3;      // pelvis pitch (+ is leaning BACK), roll, yaw
const TUM = 6;      // whole-body rotation vector, x and y — falls, flips and dives
const CPIT = 8;     // chest, relative to the pelvis: pitch, roll, yaw
const HPIT = 11;    // head: pitch, yaw
const HL = 13;      // hands and feet, root frame
const HR = 16;
const FL = 19;
const FR = 22;
const FPL = 25;     // foot pitch, toe up +
const FPR = 26;
const ELB = 27;     // how far the elbows are thrown out
const KNE = 28;     // how far the knees are
const ROLL = 29;    // how far each hand is turned over, left then right: 0 is thumb up, 1.57 palm down
const PALM_DOWN = 1.5;
const TUCK = 31;    // and how far each elbow is brought in from where ELB has it
const N = 33;

export const MODEL_H = 2.03;
export const BONE_COUNT = BONES.length;
export const BONE_TEXELS = BONE_COUNT * 3;

const THIGH = 0.46;
const SHIN = 0.45;
const UARM = 0.32;
const FARM = 0.28;
const ANKLE = 0.09;
const SH = [0.31, 0, 0.36];         // shoulder, from the chest pivot
const HIP = [0.125, 0, -0.02];      // hip, from the pelvis
const CHEST_UP = 0.12;
const HEAD_UP = 0.52;

const ease = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
const set3 = (p, i, x, y, z) => { p[i] = x; p[i + 1] = y; p[i + 2] = z; };

/** The trunk rotations a pose implies. */
function trunk(p) {
  const tl = Math.hypot(p[TUM], p[TUM + 1]);
  const T = tl > 1e-4 ? rotAxis([p[TUM] / tl, p[TUM + 1] / tl, 0], tl) : [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const pel = mul3(T, mul3(rotZ(p[PIT + 2]), mul3(rotX(p[PIT]), rotY(p[PIT + 1]))));
  const chest = mul3(pel, mul3(rotZ(p[CPIT + 2]), mul3(rotX(p[CPIT]), rotY(p[CPIT + 1]))));
  const up = apply3(pel, [0, 0, CHEST_UP]);
  const cp = [p[PEL] + up[0], p[PEL + 1] + up[1], p[PEL + 2] + up[2]];
  return { T, pel, chest, cp };
}

/** A point given in the chest's own frame, from the chest pivot, put into the root frame. */
function fromChest(tr, x, y, z) {
  const v = apply3(tr.chest, [x, y, z]);
  return [tr.cp[0] + v[0], tr.cp[1] + v[1], tr.cp[2] + v[2]];
}
function fromPelvis(p, tr, x, y, z) {
  const v = apply3(tr.pel, [x, y, z]);
  return [p[PEL] + v[0], p[PEL + 1] + v[1], p[PEL + 2] + v[2]];
}
const put = (p, i, v) => { p[i] = v[0]; p[i + 1] = v[1]; p[i + 2] = v[2]; };

/** Standing easy: the pose every clip starts from. */
function base(p) {
  p.fill(0);
  set3(p, PEL, 0, 0, 0.985);
  p[CPIT] = -0.04;
  set3(p, FL, -0.15, 0.02, ANKLE);
  set3(p, FR, 0.15, -0.02, ANKLE);
  p[ELB] = 0.35;
  p[KNE] = 0.12;
}

/** Hands hanging, slightly bent. */
function hang(p, tr, sway = 0) {
  put(p, HL, fromChest(tr, -0.37, 0.1 + sway, -0.2));
  put(p, HR, fromChest(tr, 0.37, 0.1 - sway, -0.2));
}

/**
 * The run. `ph` is the stride phase, `v` the speed, `rel` the direction of travel relative to where
 * he is facing (0 is straight ahead, PI is backpedalling).
 */
function runCycle(p, ph, v, rel, wide = 0.1) {
  const run = clamp(v / 11, 0, 1);
  const go = clamp(v / 1.5, 0, 1);
  const stance = lerp(0.6, 0.34, run);           // fraction of the cycle a foot is planted
  const reach = strideLen(v) * stance * 0.5;     // half the ground it covers while planted
  const dx = Math.sin(rel);
  const dy = Math.cos(rel);
  const back = dy < -0.2;
  const leg = (i, fi, s, q) => {
    q -= Math.floor(q);
    let a;
    let z = ANKLE;
    let pitch = 0;
    if (q < stance) {
      const t = q / stance;
      a = lerp(reach, -reach, t);
      // Rolls up onto the toe as it leaves.
      const heel = Math.max(0, t - 0.55) / 0.45;
      z += heel * heel * 0.09 * (0.5 + run);
      pitch = -heel * 0.75;
    } else {
      const t = (q - stance) / (1 - stance);
      a = lerp(-reach, reach, ease(t)) + Math.sin(Math.PI * t) * 0.1 * run;
      // The heel snaps up behind him, then the knee drives through.
      z += Math.sin(Math.PI * Math.pow(t, 0.72)) * lerp(0.1, back ? 0.26 : 0.5, run) + 0.05 * run * Math.sin(Math.PI * t);
      pitch = lerp(-0.9, 0.12, ease(t)) * (0.4 + 0.6 * run);
    }
    const h = go;
    set3(p, i, s * wide + dx * a * h, dy * a * h - 0.03, lerp(ANKLE, z, h));
    p[fi] = pitch * h * (back ? 0.4 : 1);
  };
  leg(FL, FPL, -1, ph);
  leg(FR, FPR, 1, ph + 0.5);
  const c = Math.cos(ph * Math.PI * 2);
  const s2 = Math.cos(ph * Math.PI * 4);
  p[PEL + 2] = lerp(0.985, 0.925, run) + s2 * 0.022 * go - 0.02 * go;
  p[PIT] = -(0.05 + 0.3 * run) * dy * go;
  p[PIT + 1] = dx * 0.14 * run + c * 0.03 * go;
  p[PIT + 2] = -c * 0.17 * run * dy;
  p[CPIT] = -0.05 - 0.08 * run;
  p[CPIT + 2] = c * 0.36 * run * dy;
  return { run, go, c, dy };
}

/** Yards covered by one full cycle of both legs. A walk is short; a sprint devours turf. */
export const strideLen = (v) => 1.35 + clamp(v / 14, 0, 1) * 2.35;

function pumpArm(p, i, tr, s, c, run, go) {
  // c is +1 with this hand fully forward.
  const f = (c + 1) / 2;
  const fw = [s * lerp(0.36, 0.2, run), lerp(0.16, 0.36, run), lerp(-0.18, 0.18, run)];
  const bk = [s * 0.4, lerp(0.02, -0.16, run), lerp(-0.21, -0.12, run)];
  const w = lerp(0.5, f, go);
  put(p, i, fromChest(tr, lerp(bk[0], fw[0], w), lerp(bk[1], fw[1], w), lerp(bk[2], fw[2], w)));
}

// =================================================================================================

/** What the animator remembers about one body between frames. */
export function createRig(seed = 0) {
  return {
    cur: new Float32Array(N), off: new Float32Array(N), tgt: new Float32Array(N), clip: '', w: 0, dur: 0.15,
    phase: (seed * 0.37) % 1, x: null, y: null, heading: null, seed, t: seed * 1.7,
    fall: null, side: 1, vx: 0, vy: 0, out: new Float32Array(BONE_TEXELS * 4), ball: null, headYaw: 0,
    root: [0, 0, 0], k: 1, chestW: [0, 0, 0],
  };
}

const TWO_HAND = { spin: 1 };

/**
 * Move `rig` on by `dt` for entity `e`.
 *
 * `c` is the play as the renderer sees it: { ball, holding, live, charge, thrown, look, foe, foeD }.
 */
export function animateBody(rig, e, c, dt) {
  const p = rig.tgt;
  rig.t += dt;
  const t = rig.t;

  // --- where he is, how fast, which way ----------------------------------------------------------
  const jumped = rig.x == null || Math.hypot(e.dx - rig.x, e.dy - rig.y) > 2.5;
  const moved = jumped ? 0 : Math.hypot(e.dx - rig.x, e.dy - rig.y);
  rig.x = e.dx;
  rig.y = e.dy;
  const v = e.state === 'down' ? 0 : Math.hypot(e.vx, e.vy);
  rig.phase = (rig.phase + moved / strideLen(v)) % 1;
  let want = e.viewHeading ?? e.facing;
  if (rig.heading == null || jumped) { rig.heading = want; rig.fall = null; }

  let clip = 'run';
  let dur = 0.14;
  base(p);
  let tr;

  if (e.state === 'down') {
    clip = 'down';
    dur = 0.07;
    if (!rig.fall || e.stateT < (rig.fall.last ?? 0)) {
      const a = Math.atan2(e.vx, e.vy) - rig.heading;
      const force = e.lastHitForce || 8;
      const air = clamp((2 * Math.max(e.vz, 2)) / MOVE.GRAVITY, 0.25, 0.9);
      // A big one turns him all the way over. How you fall is the difference between a tackle
      // and a highlight.
      const flips = force > 34 ? 2 : force > 22 ? 1 : 0;
      rig.fall = { d: [Math.sin(a), Math.cos(a)], air, flips, total: Math.PI / 2 + flips * Math.PI * 2, last: 0, tw: (Math.random() - 0.5) * 1.6 };
    }
    const f = rig.fall;
    f.last = e.stateT;
    const k = clamp(e.stateT / f.air, 0, 1);
    const ang = f.total * (f.flips ? k : ease(k));
    p[TUM] = -f.d[1] * ang;
    p[TUM + 1] = f.d[0] * ang;
    p[PIT + 2] = f.tw * k;
    p[PEL + 2] = lerp(0.95, 0.19, ease(k)) + (f.flips ? Math.sin(Math.PI * k) * 0.25 : 0);
    const loose = 1 - ease((e.stateT - f.air) / 0.35);
    const fl = (o, a = 1) => Math.sin(t * 17 + o + rig.seed) * 0.16 * a * loose;
    p[CPIT] = lerp(0.05, 0.3 * f.d[1] * -1, loose);
    p[HPIT] = fl(2, 1.5);
    p[HPIT + 1] = 0.4 * Math.sin(rig.seed * 3);
    tr = trunk(p);
    put(p, HL, fromChest(tr, -0.55 + fl(0), 0.12 + fl(1), 0.38 + fl(3)));
    put(p, HR, fromChest(tr, 0.6 + fl(4), 0.1 + fl(5), 0.2 + fl(6)));
    put(p, FL, fromPelvis(p, tr, -0.24 + fl(7), 0.1 + fl(8, 1.8), -0.78));
    put(p, FR, fromPelvis(p, tr, 0.2 + fl(9), 0.24 + fl(10, 1.8), -0.7));
    p[ELB] = 0.8;
    p[KNE] = 0.4;
    // On the ground, nothing is under it.
    if (k >= 1) for (const i of [HL, HR, FL, FR]) p[i + 2] = Math.max(p[i + 2], 0.07 - e.dz);
    want = rig.heading;
  } else if (e.state === 'getup') {
    clip = 'getup';
    const s = clamp(e.stateT / HIT.GETUP_TIME, 0, 1);
    const rest = 1 - ease(s * 1.7);
    const f = rig.fall;
    if (f) {
      p[TUM] = -f.d[1] * (Math.PI / 2) * rest;
      p[TUM + 1] = f.d[0] * (Math.PI / 2) * rest;
    }
    p[PEL + 2] = lerp(0.2, 0.95, ease(s));
    p[PIT] = -1.0 * Math.sin(Math.PI * clamp(s * 0.9 + 0.1, 0, 1)) * (1 - rest * 0.6);
    p[HPIT] = -p[PIT] * 0.7;
    tr = trunk(p);
    const g = 1 - ease((s - 0.35) / 0.5);
    hang(p, tr);
    p[HR] = lerp(p[HR], 0.35, g);
    p[HR + 1] = lerp(p[HR + 1], 0.35, g);
    p[HR + 2] = lerp(p[HR + 2], 0.08, g);
    set3(p, FL, -0.2, 0.22 * (1 - s), ANKLE);
    set3(p, FR, 0.2, -0.3 * (1 - s), ANKLE);
    p[FPR] = -0.7 * (1 - s);
    want = rig.heading;
  } else if (e.state === 'dive') {
    clip = 'dive';
    dur = 0.1;
    const k = ease(e.stateT / 0.16);
    p[TUM] = -1.38 * k;
    p[PEL + 2] = lerp(0.9, 0.34, k);
    p[CPIT] = 0.16;
    p[HPIT] = 0.75 * k;
    tr = trunk(p);
    if (c.holding) {
      put(p, HL, fromChest(tr, -0.42, 0.2, 0.5));
      put(p, HR, fromChest(tr, 0.12, 0.34, 0.72));
    } else {
      put(p, HL, fromChest(tr, -0.2, 0.16, 0.86));
      put(p, HR, fromChest(tr, 0.2, 0.16, 0.86));
    }
    const kick = Math.sin(t * 16) * 0.08;
    put(p, FL, fromPelvis(p, tr, -0.16, -0.12 + kick, -0.86));
    put(p, FR, fromPelvis(p, tr, 0.16, -0.18 - kick, -0.78));
    p[FPL] = p[FPR] = -1.1;
    want = e.facing;
    rig.heading = want;
    rig.fall = { d: [0, 1], air: 0.2, flips: 0, total: Math.PI / 2, last: 0, tw: 0 };
  } else {
    if (e.state === 'run') rig.fall = null;
    const spin = e.state === 'spin';
    if (spin) {
      want = e.facing + e.spinPhase * (e.spinDir >= 0 ? 1 : -1);
      rig.heading = want;
    } else {
      rig.heading += angleDiff(rig.heading, want) * Math.min(1, dt * 14);
    }
    const travel = v > 0.4 ? Math.atan2(e.vx, e.vy) : rig.heading;
    const rel = spin ? 0 : angleDiff(rig.heading, travel);
    const kick = e.kickPoseT > 0 ? 1 - e.kickPoseT / SPRITE.KICK_POSE_TIME : -1;
    const cr = e.crouch || 0;

    if (e.celebrateT > 0 && v < 5) {
      clip = 'celebrate';
      celebrate(p, rig, t, e);
    } else if (kick >= 0) {
      clip = 'kick';
      dur = 0.05;
      const s = e.roster?.foot === 'L' ? -1 : 1;
      const sw = ease(kick * 2.2);
      const dn = ease((kick - 0.6) / 0.4);
      p[PIT] = lerp(-0.1, 0.42, sw) * (1 - dn * 0.7);
      p[PIT + 2] = s * lerp(-0.5, 0.35, sw);
      p[CPIT] = -0.35 * sw;
      p[CPIT + 2] = -s * 0.4 * sw;
      p[HPIT] = -0.35;
      const K = s > 0 ? FR : FL;
      const S = s > 0 ? FL : FR;
      set3(p, S, -s * 0.14, 0, ANKLE);
      set3(p, K, s * lerp(0.2, -0.05, sw), lerp(-0.55, 0.62, sw) * (1 - dn * 0.6), lerp(0.4, 1.12, sw * sw) * (1 - dn) + ANKLE);
      p[s > 0 ? FPR : FPL] = -0.5;
      tr = trunk(p);
      put(p, s > 0 ? HL : HR, fromChest(tr, -s * 0.62, lerp(0.3, 0.1, sw), 0.32));
      put(p, s > 0 ? HR : HL, fromChest(tr, s * 0.6, -0.1, 0.05));
      p[ELB] = 0.8;
    } else if (cr > 0.02) {
      clip = 'stance';
      dur = 0.2;
      stance(p, e, cr, c, t, rig);
    } else {
      const thrown = c.thrown;
      const R = runCycle(p, rig.phase, v, rel, c.engaged ? 0.2 : 0.095);
      // Lean into a cut, and drop the shoulder on a juke.
      const lat = (e.vx - rig.vx) * Math.cos(rig.heading) - (e.vy - rig.vy) * Math.sin(rig.heading);
      rig.lean = lerp(rig.lean || 0, clamp(dt > 0 ? (lat / dt) * 0.006 : 0, -0.45, 0.45), Math.min(1, dt * 9));
      p[PIT + 1] += rig.lean;
      if (e.jukeFx > 0) p[PEL + 2] -= 0.12;
      if (e.turboActive) p[PIT] -= 0.1;
      const hold = c.holding;

      if (thrown != null && thrown < 0.42) {
        clip = 'throw';
        dur = 0.04;
        const k = ease(thrown / 0.13);
        const down = ease((thrown - 0.13) / 0.25);
        set3(p, FL, -0.14, 0.38, ANKLE);
        set3(p, FR, 0.2, -0.3, ANKLE + 0.05);
        p[FPR] = -0.7;
        p[PEL + 2] = 0.92;
        p[PIT] = -0.12;
        p[PIT + 2] = lerp(-0.5, 0.2, k);
        p[CPIT] = lerp(0.12, -0.28, k);
        p[CPIT + 2] = lerp(-0.6, 0.45, k);
        tr = trunk(p);
        const a = [lerp(0.42, 0.3, k), lerp(-0.24, 0.42, k), lerp(0.62, 0.78, k)];
        put(p, HR, fromChest(tr, lerp(a[0], 0.02, down), lerp(a[1], 0.42, down), lerp(a[2], 0.02, down)));
        put(p, HL, fromChest(tr, -0.4, lerp(0.3, 0.05, k), 0.02));
        p[ELB] = 0.7;
      } else if (hold && c.passer) {
        // In the pocket: ball high in both hands, bouncing on his toes, cocked back as he charges.
        clip = c.charge > 0 ? 'cock' : 'pocket';
        const w = c.charge > 0 ? 1 : 0;
        p[PIT + 2] = lerp(-0.25, -0.75, w);
        p[CPIT + 2] = lerp(-0.12, -0.45, w);
        p[CPIT] = lerp(-0.06, 0.12, w);
        p[PEL + 2] -= 0.05;
        if (v < 1) {
          const bounce = Math.abs(Math.sin(t * 7)) * 0.03;
          set3(p, FL, -0.2, 0.2, ANKLE + bounce);
          set3(p, FR, 0.22, -0.18, ANKLE + 0.03 - bounce * 0.5);
        }
        tr = trunk(p);
        if (w) {
          put(p, HR, fromChest(tr, 0.42, -0.2, 0.58));
          put(p, HL, fromChest(tr, -0.16, 0.42, 0.22));
        } else {
          put(p, HR, fromChest(tr, 0.13, 0.31, 0.22));
          put(p, HL, fromChest(tr, 0.0, 0.34, 0.2));
        }
        p[ELB] = 0.75;
        p[HPIT + 1] = -(p[PIT + 2] + p[CPIT + 2]);
      } else if (c.reach && c.reach.k > 0) {
        // Going up for it: both hands to where the ball is about to be.
        clip = 'reach';
        dur = 0.18;
        tr = trunk(p);
        const q = toRoot(rig, e, c.reach.p);
        const shd = fromChest(tr, 0, 0.05, 0.4);
        const d = [q[0] - shd[0], q[1] - shd[1], q[2] - shd[2]];
        const L = Math.hypot(...d) || 1;
        const m = Math.min(L, 0.56) / L;
        const at = [shd[0] + d[0] * m, shd[1] + d[1] * m, shd[2] + d[2] * m];
        put(p, HL, [at[0] - 0.09, at[1], at[2]]);
        put(p, HR, [at[0] + 0.09, at[1], at[2]]);
        p[ELB] = 0.5;
        if (e.dz > 0.2) {
          put(p, FL, fromPelvis(p, tr, -0.13, -0.05, -0.78));
          put(p, FR, fromPelvis(p, tr, 0.13, -0.3, -0.62));
        }
      } else if (c.engaged && !hold) {
        // Hand fighting: pads low, hands on his man, feet chopping.
        clip = 'engage';
        dur = 0.16;
        const push = Math.sin(t * 9 + rig.seed) * 0.05;
        const chop = t * 5 + rig.seed;
        if (v < 2.2) {
          for (const [i, s, o] of [[FL, -1, 0], [FR, 1, 0.5]]) {
            const q = Math.sin((chop + o) * Math.PI * 2);
            set3(p, i, s * 0.26, (s > 0 ? -0.24 : 0.06) + q * 0.05, ANKLE + Math.max(0, q) * 0.07);
          }
        }
        p[PEL + 2] = 0.8;
        p[PIT] = -0.42;
        p[PIT + 1] += Math.sin(t * 3 + rig.seed) * 0.06;
        p[CPIT] = -0.12;
        p[KNE] = 0.4;
        tr = trunk(p);
        put(p, HL, fromChest(tr, -0.2, 0.46 + push, 0.24));
        put(p, HR, fromChest(tr, 0.2, 0.46 - push, 0.22));
        p[ELB] = 0.75;
      } else if (c.wrap) {
        // Closing on the ball carrier: arms open, hips down.
        clip = 'wrap';
        p[PEL + 2] -= 0.1;
        p[PIT] -= 0.18;
        tr = trunk(p);
        put(p, HL, fromChest(tr, -0.42, 0.42, 0.1));
        put(p, HR, fromChest(tr, 0.42, 0.42, 0.06));
        p[ELB] = 0.9;
      } else {
        clip = v > 0.6 ? 'run' : 'idle';
        dur = 0.2;
        if (v <= 0.6) idle(p, rig, t);
        tr = trunk(p);
        const cL = -R.c * (R.dy < 0 ? 0.4 : 1);
        if (v > 0.6) {
          pumpArm(p, HL, tr, -1, cL, R.run, R.go);
          pumpArm(p, HR, tr, 1, -cL, R.run, R.go);
        } else if (!p.handsSet) hang(p, tr, 0);
        p[ELB] = lerp(0.35, 0.55, R.run);
        if (hold) {
          clip = spin ? 'spin' : 'carry';
          if (e.vx < -3) rig.side = -1; else if (e.vx > 3) rig.side = 1;
          const s = rig.side;
          put(p, s > 0 ? HR : HL, fromChest(tr, s * 0.21, 0.25, 0.02));
          if (TWO_HAND[clip]) put(p, s > 0 ? HL : HR, fromChest(tr, s * 0.02, 0.32, 0.06));
          // The other arm is out in front of anybody close: a stiff arm.
          else if (c.foe && c.foeD < 2.4) {
            const q = toRoot(rig, e, [c.foe.dx, c.foe.dy, c.foe.dz + 1.3]);
            const a = Math.atan2(q[0], q[1]);
            if (Math.sign(a) === -s && Math.abs(a) < 2) put(p, s > 0 ? HL : HR, fromChest(tr, Math.sin(a) * 0.62 - s * 0.2, Math.cos(a) * 0.5, 0.34));
          }
        }
      }
      if (e.dz > 0.35 && clip !== 'reach') {
        // Airborne on his feet: the legs trail instead of running on nothing.
        put(p, FL, fromPelvis(p, trunk(p), -0.14, 0.14, -0.66));
        put(p, FR, fromPelvis(p, trunk(p), 0.14, -0.34, -0.6));
      }
    }
  }
  rig.vx = e.vx;
  rig.vy = e.vy;

  // --- eyes on the ball --------------------------------------------------------------------------
  if (clip !== 'down' && clip !== 'dive') {
    p[HPIT] += -(p[PIT] + p[CPIT]) * 0.82;
    if (c.look && !c.holding) {
      const q = toRoot(rig, e, c.look);
      const a = clamp(Math.atan2(q[0], q[1] + 1e-4), -1.15, 1.15);
      const turn = -a - (p[PIT + 2] + p[CPIT + 2]);
      rig.headYaw = lerp(rig.headYaw, clamp(turn, -1.2, 1.2), Math.min(1, dt * 8));
      p[HPIT + 1] = rig.headYaw;
      if (q[2] > 2) p[HPIT] += clamp((q[2] - 2) / Math.max(3, Math.hypot(q[0], q[1])), 0, 0.7);
    } else if (!p[HPIT + 1]) {
      rig.headYaw = lerp(rig.headYaw, -(p[PIT + 2] + p[CPIT + 2]), Math.min(1, dt * 8));
      p[HPIT + 1] = rig.headYaw;
    }
  }

  settle(rig, clip, dur, dt, jumped);
}

/**
 * Transitions. When the clip changes, whatever the difference is between the pose he was in and the
 * pose he should now be in is kept as an offset and faded away — so nothing ever pops, and nothing
 * ever lags behind the motion either.
 */
function settle(rig, clip, dur, dt, snap) {
  const { tgt, cur, off } = rig;
  if (snap || !rig.clip) {
    rig.w = 0;
  } else if (clip !== rig.clip) {
    for (let i = 0; i < N; i++) off[i] = cur[i] - tgt[i];
    // A flipped body has been all the way round; unwind it the short way.
    const l = Math.hypot(off[TUM], off[TUM + 1]);
    if (l > Math.PI) {
      const k = (l - Math.round(l / (Math.PI * 2)) * Math.PI * 2) / l;
      off[TUM] *= k;
      off[TUM + 1] *= k;
    }
    rig.w = 1;
    rig.dur = dur;
  }
  rig.clip = clip;
  if (rig.w > 0) rig.w = Math.max(0, rig.w - dt / rig.dur);
  const s = ease(rig.w);
  for (let i = 0; i < N; i++) cur[i] = tgt[i] + off[i] * s;
}

function stance(p, e, cr, c, t, rig) {
  const breathe = Math.sin(t * 2.2 + rig.seed) * 0.008;
  const role = e.role;
  if (e.stanceOverride > 1 || (e.stanceOverride && role === 'QB')) {
    // The holder, down on a knee with his hands out for the ball.
    const k = clamp(cr, 0, 1);
    p[PEL + 2] = lerp(0.98, 0.5, k);
    p[PIT] = -0.35 * k;
    set3(p, FL, -0.18, 0.3 * k, ANKLE);
    set3(p, FR, 0.16, -0.42 * k, lerp(ANKLE, 0.12, k));
    p[FPR] = -1.2 * k;
    const tr = trunk(p);
    put(p, HL, fromChest(tr, -0.1, 0.45, 0.02));
    put(p, HR, fromChest(tr, 0.12, 0.45, -0.02));
    return;
  }
  if (role === 'C' || role === 'G' || role === 'DL') {
    const k = cr;
    const d = role === 'DL';
    p[PEL + 2] = lerp(0.98, d ? 0.72 : 0.68, k) + breathe;
    p[PEL + 1] = -0.12 * k;
    p[PIT] = lerp(-0.04, d ? -1.22 : -1.0, k);
    p[CPIT] = lerp(-0.04, -0.08, k);
    set3(p, FL, -lerp(0.15, 0.27, k), 0.06 * k, ANKLE);
    set3(p, FR, lerp(0.15, 0.27, k), -0.3 * k, ANKLE + 0.03 * k);
    p[FPR] = -0.5 * k;
    p[KNE] = 0.45;
    p[HPIT] = 0.2 * k;
    const tr = trunk(p);
    hang(p, tr);
    const down = [0.1, 0.62, 0.1];
    const R = [lerp(p[HR], down[0], k), lerp(p[HR + 1], down[1], k), lerp(p[HR + 2], down[2], k)];
    put(p, HR, R);
    if (role === 'C') put(p, HL, [lerp(p[HL], -0.06, k), lerp(p[HL + 1], 0.62, k), lerp(p[HL + 2], 0.12, k)]);
    else put(p, HL, [lerp(p[HL], -0.24, k), lerp(p[HL + 1], 0.2, k), lerp(p[HL + 2], 0.52, k)]);
    p[ELB] = 0.25;
    return;
  }
  const k = clamp(cr / 0.35, 0, 1);
  p[PEL + 2] = lerp(0.98, 0.86, k) + breathe;
  p[PIT] = -0.42 * k;
  p[CPIT] = -0.1 * k;
  p[KNE] = 0.3;
  if (role === 'WR') {
    // Coiled, one foot back, arms loose.
    p[PIT] = -0.5 * k;
    set3(p, FL, -0.12, 0.26 * k, ANKLE);
    set3(p, FR, 0.12, -0.34 * k, ANKLE + 0.04 * k);
    p[FPR] = -0.7 * k;
    const tr = trunk(p);
    put(p, HL, fromChest(tr, -0.3, 0.1, -0.16));
    put(p, HR, fromChest(tr, 0.28, 0.3, 0.0));
    return;
  }
  set3(p, FL, -lerp(0.15, 0.27, k), 0.05, ANKLE);
  set3(p, FR, lerp(0.15, 0.27, k), -0.08, ANKLE);
  const tr = trunk(p);
  if (role === 'QB') {
    p[PIT] = -0.22 * k;
    const q = trunk(p);
    put(p, HL, fromChest(q, -0.09, 0.44, 0.02));
    put(p, HR, fromChest(q, 0.09, 0.44, 0.0));
  } else if (role === 'RB') {
    // Hands on his thighs.
    put(p, HL, fromChest(tr, -0.26, 0.26, -0.2));
    put(p, HR, fromChest(tr, 0.26, 0.26, -0.2));
  } else {
    // A defender: hands out in front, twitching.
    const w = Math.sin(t * 5 + rig.seed) * 0.03;
    put(p, HL, fromChest(tr, -0.34, 0.36 + w, -0.02));
    put(p, HR, fromChest(tr, 0.34, 0.36 - w, -0.02));
    p[PEL] = Math.sin(t * 1.7 + rig.seed) * 0.03;
  }
  p[ELB] = 0.6;
}

function idle(p, rig, t) {
  const s = rig.seed;
  const kind = Math.floor(s * 7) % 3;
  p[PEL + 2] = 0.975 + Math.sin(t * 1.9 + s) * 0.006;
  p[PEL] = Math.sin(t * 0.6 + s) * 0.03;
  p[PIT + 1] = Math.sin(t * 0.6 + s) * 0.03;
  p[CPIT] = -0.06 + Math.sin(t * 1.9 + s) * 0.012;
  if (kind === 1) {
    const tr = trunk(p);
    // Hands on his hips.
    put(p, HL, fromChest(tr, -0.27, 0.06, -0.1));
    put(p, HR, fromChest(tr, 0.27, 0.06, -0.1));
    p.handsSet = true;
  } else p.handsSet = false;
}

function celebrate(p, rig, t, e) {
  const el = CELEB.POSE_TIME - e.celebrateT;
  const kind = Math.floor(Math.abs(rig.seed) * 13) % 4;
  p[CPIT] = 0.12;
  p[HPIT] = 0.25;
  if (kind === 0) {
    // Both arms up, bouncing.
    const j = Math.abs(Math.sin(el * 9));
    p[PEL + 2] = 0.9 + j * 0.22;
    p[FL + 2] = p[FR + 2] = ANKLE + j * 0.16;
    const tr = trunk(p);
    put(p, HL, fromChest(tr, -0.4, 0.05, 0.86));
    put(p, HR, fromChest(tr, 0.4, 0.05, 0.86));
  } else if (kind === 1) {
    // The flex.
    const s = Math.sin(el * 8) * 0.04;
    p[PEL + 2] = 0.9;
    set3(p, FL, -0.3, 0.05, ANKLE);
    set3(p, FR, 0.3, -0.05, ANKLE);
    p[CPIT] = -0.1 + s;
    const tr = trunk(p);
    put(p, HL, fromChest(tr, -0.44, 0.12, 0.58 + s));
    put(p, HR, fromChest(tr, 0.44, 0.12, 0.58 + s));
    p[ELB] = 1;
  } else if (kind === 2) {
    // Chest out, arms wide, walking it off.
    p[CPIT] = 0.24;
    const tr = trunk(p);
    put(p, HL, fromChest(tr, -0.8, 0.12, 0.3));
    put(p, HR, fromChest(tr, 0.8, 0.12, 0.3));
  } else {
    // Pointing at the sky, one fist pumping.
    const tr = trunk(p);
    put(p, HR, fromChest(tr, 0.3, 0.12, 0.88));
    put(p, HL, fromChest(tr, -0.32, 0.34, 0.1 + Math.sin(el * 14) * 0.16));
  }
}

/** World point to a man's root frame, in model units. */
function toRoot(rig, e, w) {
  const x = w[0] - e.dx;
  const y = w[1] - e.dy;
  const c = Math.cos(rig.heading);
  const s = Math.sin(rig.heading);
  return [(x * c - y * s) / rig.k, (x * s + y * c) / rig.k, (w[2] - e.dz) / rig.k];
}

// =================================================================================================
// POSE -> BONES
// =================================================================================================

/** Bend a two-bone limb from `a` to `t`. Returns the joint, the end and both rotations. */
function limbIK(a, t, l1, l2, pole, flip) {
  let d = [t[0] - a[0], t[1] - a[1], t[2] - a[2]];
  let L = Math.hypot(d[0], d[1], d[2]);
  const max = (l1 + l2) * 0.998;
  if (L < 1e-4) { d = [0, 0, -1]; L = 1e-4; }
  const u = [d[0] / L, d[1] / L, d[2] / L];
  L = clamp(L, Math.abs(l1 - l2) + 0.03, max);
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  let q = dot(pole, u);
  let n = [pole[0] - u[0] * q, pole[1] - u[1] * q, pole[2] - u[2] * q];
  if (Math.hypot(...n) < 0.05) { q = u[2]; n = [-u[0] * q, -u[1] * q, 1 - u[2] * q]; }
  n = norm(n);
  const j = [a[0] + u[0] * x + n[0] * h, a[1] + u[1] * x + n[1] * h, a[2] + u[2] * x + n[2] * h];
  const end = [a[0] + u[0] * L, a[1] + u[1] * L, a[2] + u[2] * L];
  // The hinge axis is shared, so the joint only ever folds the way a joint folds.
  const f = flip ? [-n[0], -n[1], -n[2]] : n;
  const frame = (up) => {
    const X = norm(cross(f, up));
    const Y = cross(up, X);
    return [X[0], Y[0], up[0], X[1], Y[1], up[1], X[2], Y[2], up[2]];
  };
  const R1 = frame(norm([a[0] - j[0], a[1] - j[1], a[2] - j[2]]));
  const R2 = frame(norm([j[0] - end[0], j[1] - end[1], j[2] - end[2]]));
  return { j, end, R1, R2 };
}

/** A hand turned over at the wrist. The flatter the palm, the more level the hand, the way one lies on a table. */
function turned(R, s, roll) {
  const flat = clamp(roll / PALM_DOWN, 0, 1);
  const up = norm([R[2], R[5], R[8] * (1 - flat)]);
  const X = norm(cross([R[1], R[4], R[7]], up));
  const Y = cross(up, X);
  return mul3([X[0], Y[0], up[0], X[1], Y[1], up[1], X[2], Y[2], up[2]], rotZ(s * roll));
}

/**
 * Write one body's bone matrices (three texels each) into `rig.out`.
 * `o`: { x, y, z, height, girth, head } in yards; head is the BIG HEADS scale.
 */
export function solve(rig, o) {
  const p = rig.cur;
  const k = o.height / MODEL_H;
  const g = o.girth;
  rig.k = k;
  const tr = trunk(p);
  const fwd = apply3(tr.T, [0, 1, 0]);
  const right = apply3(tr.T, [1, 0, 0]);
  const crossR = apply3(tr.chest, [1, 0, 0]);
  const chestF = apply3(tr.chest, [0, 1, 0]);
  const chestU = apply3(tr.chest, [0, 0, 1]);

  const head = mul3(tr.chest, mul3(rotZ(p[HPIT + 1]), rotX(p[HPIT])));
  const hp = fromChest(tr, 0, 0, HEAD_UP);

  const R = new Array(BONE_COUNT);
  const P = new Array(BONE_COUNT);
  R[B.pelvis] = tr.pel; P[B.pelvis] = [p[PEL], p[PEL + 1], p[PEL + 2]];
  R[B.chest] = tr.chest; P[B.chest] = tr.cp;
  R[B.head] = head; P[B.head] = hp;

  for (const s of [-1, 1]) {
    const L = s < 0;
    // Arm. The elbow goes down and back, and out by as much as the pose asks.
    const sh = fromChest(tr, SH[0] * s * g, SH[1], SH[2]);
    const hi = L ? HL : HR;
    const out = p[ELB] * (1 - p[TUCK + !L]);
    const pole = [0, 1, 2].map((i) => crossR[i] * s * out - chestF[i] * 0.6 - chestU[i] * (0.75 - out * 0.3));
    const A = limbIK(sh, [p[hi], p[hi + 1], p[hi + 2]], UARM, FARM, pole, true);
    R[L ? B.uarmL : B.uarmR] = A.R1; P[L ? B.uarmL : B.uarmR] = sh;
    R[L ? B.farmL : B.farmR] = A.R2; P[L ? B.farmL : B.farmR] = A.j;
    R[L ? B.handL : B.handR] = p[ROLL + !L] ? turned(A.R2, s, p[ROLL + !L]) : A.R2; P[L ? B.handL : B.handR] = A.end;
    // Leg. The knee goes forward and a little out.
    const hipv = apply3(tr.pel, [HIP[0] * s * (0.7 + 0.3 * g), 0, HIP[2]]);
    const hip = [p[PEL] + hipv[0], p[PEL + 1] + hipv[1], p[PEL + 2] + hipv[2]];
    const fi = L ? FL : FR;
    const kp = [0, 1, 2].map((i) => fwd[i] + right[i] * s * p[KNE]);
    const G = limbIK(hip, [p[fi], p[fi + 1], p[fi + 2]], THIGH, SHIN, kp, false);
    R[L ? B.thighL : B.thighR] = G.R1; P[L ? B.thighL : B.thighR] = hip;
    R[L ? B.shinL : B.shinR] = G.R2; P[L ? B.shinL : B.shinR] = G.j;
    R[L ? B.footL : B.footR] = mul3(tr.T, rotX(p[L ? FPL : FPR])); P[L ? B.footL : B.footR] = G.end;
  }

  const c = Math.cos(rig.heading);
  const sn = Math.sin(rig.heading);
  const Z = [c, sn, 0, -sn, c, 0, 0, 0, 1];
  const out = rig.out;
  const hs = o.head ?? 1;
  for (let b = 0; b < BONE_COUNT; b++) {
    const M = mul3(Z, R[b]);
    const uniform = b === B.head || b === B.footL || b === B.footR || b === B.handL || b === B.handR;
    const sx = (b === B.head ? hs : uniform ? 0.5 + 0.5 * g : g) * k;
    const sz = (b === B.head ? hs : uniform ? 0.5 + 0.5 * g : 1) * k;
    const pos = apply3(Z, P[b]);
    const rest = BONES[b][2];
    // The rest offset is along the bone's own axes, before girth moves the joint sideways.
    const r = [rest[0] * sx, rest[1] * sx, rest[2] * sz];
    for (let i = 0; i < 3; i++) {
      const m0 = M[i * 3];
      const m1 = M[i * 3 + 1];
      const m2 = M[i * 3 + 2];
      const w = (i === 0 ? o.x : i === 1 ? o.y : o.z) + pos[i] * k - (m0 * r[0] + m1 * r[1] + m2 * r[2]);
      const q = (b * 3 + i) * 4;
      out[q] = m0 * sx;
      out[q + 1] = m1 * sx;
      out[q + 2] = m2 * sz;
      out[q + 3] = w;
    }
  }
  const world = (v) => { const q = apply3(Z, v); return [o.x + q[0] * k, o.y + q[1] * k, o.z + q[2] * k]; };
  rig.root = [o.x, o.y, o.z];
  rig.headW = world(hp);
  rig.chestW = world(fromChest(tr, 0, 0, 0.25));

  // --- where a carried ball goes: in his hands, not near them ------------------------------------
  const hr = [p[HR], p[HR + 1], p[HR + 2]];
  const hl = [p[HL], p[HL + 1], p[HL + 2]];
  const clip = rig.clip;
  let at;
  let axis;
  if (clip === 'throw' || clip === 'cock') {
    at = [hr[0], hr[1], hr[2] + 0.09];
    axis = [0.15, 1, 0.25];
  } else if (clip === 'pocket' || clip === 'reach' || clip === 'stance') {
    at = [(hr[0] + hl[0]) / 2, (hr[1] + hl[1]) / 2 + 0.03, (hr[2] + hl[2]) / 2 + 0.05];
    axis = crossR.map((v, i) => v * 0.6 + [0, 0.5, 0.6][i]);
  } else {
    // Tucked: nose in the hand, back end against the ribs and elbow.
    const s = clip === 'dive' ? 1 : rig.side;
    const h = s > 0 ? hr : hl;
    const e = P[s > 0 ? B.farmR : B.farmL];
    axis = [h[0] - e[0], h[1] - e[1], h[2] - e[2]];
    const inn = crossR.map((v, i) => -v * s * 0.03 + chestF[i] * 0.03 + chestU[i] * 0.07);
    at = [0, 1, 2].map((i) => h[i] * 0.62 + e[i] * 0.38 + inn[i]);
  }
  rig.ball = { p: world(at), a: apply3(Z, norm(axis)) };
}

// =================================================================================================
// PEOPLE WHO ARE NOT PLAYING
// =================================================================================================

// The height of the chairs, and of a wrist lying on the desk, in model units. Measured, so that nobody's
// sleeves or fingers go through the top of it: check all ten of them if either moves.
const SEAT_Z = 0.87;
const DESK_Z = 0.985;

/**
 * A civilian: an official, a coach, an announcer. `act` picks what he is doing.
 * `talk` 0..1 is how animated he is; `look` is a yaw to turn his head to.
 */
export function animateCivilian(rig, act, dt, { talk = 0, look = 0, heading = 0, nod = 0 } = {}) {
  const p = rig.tgt;
  rig.t += dt;
  const t = rig.t;
  const s = rig.seed;
  base(p);
  rig.heading = heading;
  let dur = 0.3;
  if (act === 'seated') {
    // Behind the desk: forearms on it, leaning in, hands going when he is making a point.
    p[PEL + 2] = SEAT_Z;
    set3(p, FL, -0.17, 0.42, ANKLE);
    set3(p, FR, 0.17, 0.42, ANKLE);
    p[PIT] = -0.05 - 0.05 * talk;
    p[PIT + 2] = look * 0.18;
    p[CPIT] = -0.09 + Math.sin(t * 1.6 + s) * 0.012;
    p[CPIT + 1] = Math.sin(t * 0.7 + s) * 0.025 + Math.sin(t * 2.3 + s) * 0.03 * talk;
    p[CPIT + 2] = look * 0.22;
    p[HPIT + 1] = look * 0.6 + Math.sin(t * 1.3 + s) * 0.05;
    p[HPIT] = 0.08 + Math.sin(t * 3.7 + s) * 0.05 * talk + Math.sin(t * 5.1) * 0.03 * talk + nod * Math.sin(t * 6) * 0.07;
    // One hand makes most of the points and now and then they both do. In between they lie on the desk, with
    // the elbows out past the edge of it, so no part of an arm goes through the top.
    const up = (at, speed) => ease((Math.sin(t * speed + s + at) - 0.05) * 1.5) * talk;
    const gl = up(2.4, 1.55);
    const gr = up(0, 2.1);
    const chop = Math.sin(t * 8.5 + s) * 0.022;
    const y = 0.35 + 0.03 * Math.sin(s * 5);
    set3(p, HL, -0.18 - gl * 0.17, y + gl * 0.08, DESK_Z + gl * (0.24 + chop));
    set3(p, HR, 0.18 + gr * 0.18, y + 0.02 + gr * 0.07, DESK_Z + gr * (0.27 - chop));
    p[ELB] = 1;
    p[ROLL] = PALM_DOWN * (1 - gl);
    p[ROLL + 1] = PALM_DOWN * (1 - gr);
    p[TUCK] = 0.85 * gl;
    p[TUCK + 1] = 0.85 * gr;
  } else {
    p[PEL + 2] = 0.98 + Math.sin(t * 1.8 + s) * 0.005;
    p[PEL] = Math.sin(t * 0.5 + s) * 0.03;
    const tr = trunk(p);
    if (act === 'arms') {
      // Touchdown.
      put(p, HL, fromChest(tr, -0.3, 0.06, 0.88));
      put(p, HR, fromChest(tr, 0.3, 0.06, 0.88));
    } else if (act === 'ready') {
      p[PEL + 2] = 0.86;
      p[PIT] = -0.4;
      const q = trunk(p);
      put(p, HL, fromChest(q, -0.24, 0.3, -0.16));
      put(p, HR, fromChest(q, 0.24, 0.3, -0.16));
      dur = 0.4;
    } else if (act === 'folded') {
      put(p, HL, fromChest(tr, 0.12, 0.24, 0.16));
      put(p, HR, fromChest(tr, -0.12, 0.27, 0.12));
      p[ELB] = 0.8;
    } else if (act === 'clap') {
      const w = 0.05 + Math.abs(Math.sin(t * 9 + s)) * 0.12;
      put(p, HL, fromChest(tr, -w, 0.36, 0.2));
      put(p, HR, fromChest(tr, w, 0.36, 0.2));
      p[ELB] = 0.7;
    } else if (act === 'cheer') {
      const j = Math.abs(Math.sin(t * 7 + s));
      p[PEL + 2] = 0.92 + j * 0.2;
      p[FL + 2] = p[FR + 2] = ANKLE + j * 0.14;
      const q = trunk(p);
      put(p, HL, fromChest(q, -0.38, 0.05, 0.84));
      put(p, HR, fromChest(q, 0.38, 0.05, 0.84));
    } else {
      put(p, HL, fromChest(tr, -0.27, 0.06, -0.1));
      put(p, HR, fromChest(tr, 0.27, 0.06, -0.1));
      p[ELB] = 0.6;
    }
    p[HPIT + 1] = look + Math.sin(t * 0.8 + s) * 0.12;
  }
  settle(rig, act, dur, dt, false);
}

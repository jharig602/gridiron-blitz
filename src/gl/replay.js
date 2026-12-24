import { lerp, clamp, angleDiff } from '../core/mathx.js';

/**
 * THE TAPE. Records where everybody was while a play was live, keeps the plays worth seeing again,
 * and hands them back a moment at a time so the renderer can shoot them from somewhere better.
 *
 * Bodies are pooled and repainted every possession, so a clip carries its own copy of who was who.
 * It only reads the game.
 */

const HZ = 30;
const KEEP = 14;                 // clips held at once
const MAX_FRAMES = HZ * 14;

/** Moments around the mark worth showing, seconds: [before, after]. */
const WINDOW = { td: [4.6, 1.3], sixed: [5.2, 1.2], int: [1.9, 2.6], fumble: [1.7, 2.0], hit: [1.7, 1.5], sack: [2.0, 1.4], latehit: [1.2, 1.5], catch: [2.2, 1.6] };
const WEIGHT = { sixed: 10, td: 8, fumble: 7, int: 7, latehit: 5.5, hit: 5, sack: 4, catch: 4 };

const NUM = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'speed', 'crouch', 'spinPhase', 'stateT', 'hitFlash', 'celebrateT', 'kickPoseT', 'jukeFx', 'fireT'];
const RAW = ['state', 'spinDir', 'isSet', 'onFire', 'turboActive', 'lastHitForce', 'assignment', 'blockedT', 'tumbleDir', 'stanceOverride'];

export function createTape() {
  let frames = [];
  let cast = [];
  let marks = [];
  let clock = 0;
  let nextAt = 0;
  const T = {
    clips: [],
    made: 0,
    /** The most recent play, worth keeping or not: what the big screen shows until the next snap. */
    lastClip: null,
    /** A new snap: wipe the reel. */
    roll(state) {
      frames = [];
      marks = [];
      clock = 0;
      nextAt = 0;
      cast = state.entities.map((e) => ({ ...e, trail: [], embers: [], hitCd: null, ai: null }));
    },
    sample(state, dt) {
      clock += dt;
      if (!cast.length || clock < nextAt || frames.length >= MAX_FRAMES) return;
      nextAt = clock + 1 / HZ;
      const b = state.ball;
      frames.push({
        t: clock,
        e: state.entities.map((e) => ({ n: NUM.map((k) => e[k] || 0), r: RAW.map((k) => e[k]), h: e.viewHeading ?? e.facing, f: e.facing })),
        b: { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, spin: b.spin, state: b.state, c: state.entities.indexOf(b.carrier), by: state.entities.indexOf(b.thrownBy), to: state.entities.indexOf(b.intendedFor), isKick: b.isKick },
      });
    },
    /** Something just happened that may be worth seeing again. */
    mark(kind, info = {}) { if (frames.length) marks.push({ kind, t: clock, info }); },
    /** The play is over: cut the best of it into a clip. */
    cut(meta = {}) {
      if (!cast.length || frames.length < HZ) { marks = []; return null; }
      if (!marks.length) {
        const t1 = frames[frames.length - 1].t;
        const fs = frames.filter((f) => f.t >= t1 - 5);
        T.lastClip = { kind: 'play', info: {}, ...meta, cast, frames: fs, t0: fs[0].t, t1, mark: Math.max(fs[0].t, t1 - 1.5), weight: 0 };
        cast = [];
        return null;
      }
      const m = marks.slice().sort((a, b) => WEIGHT[b.kind] + (b.info.force || 0) / 40 - WEIGHT[a.kind] - (a.info.force || 0) / 40)[0];
      const [pre, post] = WINDOW[m.kind];
      const fs = frames.filter((f) => f.t >= m.t - pre && f.t <= m.t + post);
      const all = marks;
      marks = [];
      if (fs.length < HZ * 0.8) { cast = []; return null; }
      // The clip is OF the biggest thing in the play, but it knows about the others.
      const info = {};
      for (const k of all) for (const f of ['score', 'give']) if (k.info[f] != null) info[f] = k.info[f];
      const clip = {
        id: ++T.made, kind: m.kind, info: { ...info, ...m.info }, ...meta, cast, frames: fs, t0: fs[0].t, t1: fs[fs.length - 1].t, mark: m.t,
        weight: WEIGHT[m.kind] + (m.info.force || 0) / 40,
      };
      T.lastClip = clip;
      cast = [];
      T.clips.push(clip);
      if (T.clips.length > KEEP) {
        const worst = T.clips.slice().sort((a, b) => a.weight - b.weight)[0];
        T.clips.splice(T.clips.indexOf(worst), 1);
      }
      return clip;
    },
    reset() { T.clips = []; T.lastClip = null; frames = []; marks = []; cast = []; },
    /** The best few, back in the order they happened. */
    best(n = 3) {
      const top = T.clips.slice().sort((a, b) => b.weight - a.weight).slice(0, n);
      return T.clips.filter((c) => top.includes(c));
    },
  };
  return T;
}

/**
 * Play a clip back. `at(t)` takes seconds since the replay started and returns the bodies and the
 * ball at that moment — running a little under full speed, and slowing right down around the thing
 * you are meant to be looking at.
 */
export function createPlayback(clip) {
  const cast = clip.cast.map((c) => ({ ...c }));
  const ball = { state: 'dead', carrier: null, spotted: false, snapFx: null, kickPose: null };
  const frames = clip.frames;
  // Build the slow-motion map once: real seconds at each step of clip time.
  const map = [];
  let real = 0;
  for (let t = clip.t0; t <= clip.t1; t += 1 / 60) {
    const d = Math.abs(t - clip.mark);
    const speed = lerp(0.26, 0.85, clamp((d - 0.28) / 0.6, 0, 1));
    map.push([real, t]);
    real += 1 / 60 / speed;
  }
  const length = real;
  let i = 0;
  const clipTime = (s) => {
    const q = clamp(s, 0, length - 1e-3);
    if (map[i][0] > q) i = 0;
    while (i + 1 < map.length && map[i + 1][0] <= q) i++;
    const n = map[Math.min(i + 1, map.length - 1)];
    const k = n[0] > map[i][0] ? (q - map[i][0]) / (n[0] - map[i][0]) : 0;
    return lerp(map[i][1], n[1], k);
  };
  const focus = { x: null, y: 0, z: 0 };
  return {
    clip, length, cast, ball,
    at(s, dt) {
      const t = clipTime(s);
      let j = 0;
      while (j + 2 < frames.length && frames[j + 1].t <= t) j++;
      const a = frames[j];
      const b = frames[j + 1];
      const k = clamp((t - a.t) / Math.max(1e-6, b.t - a.t), 0, 1);
      cast.forEach((e, n) => {
        const p = a.e[n];
        const q = b.e[n];
        // A body that was picked up and put somewhere else between frames is not sliding there.
        const cut = Math.hypot(p.n[0] - q.n[0], p.n[1] - q.n[1]) > 2;
        NUM.forEach((key, m) => { e[key] = cut ? p.n[m] : lerp(p.n[m], q.n[m], k); });
        RAW.forEach((key, m) => { e[key] = p.r[m]; });
        if (p.r[0] !== q.r[0]) e.stateT = p.n[9] + (t - a.t);
        e.dx = e.px = e.x; e.dy = e.py = e.y; e.dz = e.pz = e.z;
        e.viewHeading = p.h + angleDiff(p.h, q.h) * k;
        e.facing = p.f + angleDiff(p.f, q.f) * k;
      });
      const g = a.b;
      const h = b.b;
      const jump = Math.hypot(g.x - h.x, g.y - h.y) > 3;
      for (const key of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'spin']) ball[key] = jump ? g[key] : lerp(g[key], h[key], k);
      ball.dx = ball.x; ball.dy = ball.y; ball.dz = ball.z;
      ball.state = g.state;
      ball.isKick = g.isKick;
      ball.carrier = cast[g.c] || null;
      ball.thrownBy = cast[g.by] || null;
      ball.intendedFor = cast[g.to] || null;
      // The camera operator: on the ball, a touch behind it, never twitching.
      const r = focus.x == null ? 1 : Math.min(1, dt * 4.5);
      focus.x = lerp(focus.x ?? ball.x, ball.x, r);
      focus.y = lerp(focus.y || ball.y, ball.y, r);
      focus.z = lerp(focus.z, clamp(ball.z, 0.6, 5), r);
      return { t, focus, done: s >= length };
    },
    /** Where the camera is for this clip. `angle` 0 is the main one, 1 the second look. */
    camera(angle, s) {
      const f = focus;
      const side = f.x > 27 ? -1 : 1;
      const close = clip.kind === 'hit' || clip.kind === 'latehit' || clip.kind === 'sack' || clip.kind === 'fumble';
      if (angle === 1) {
        return { type: 'tv', eye: [clamp(f.x + side * (close ? 3.4 : 5), -3, 56), f.y + (close ? 6.5 : 12), close ? 1.5 : 2.4], at: [f.x, f.y, 0.9 + f.z * 0.25], fov: close ? 0.62 : 0.55 };
      }
      const push = 1 - 0.12 * clamp(s / length, 0, 1);
      const d = (close ? 7.6 : 12.5) * push;
      return { type: 'tv', eye: [clamp(f.x + side * d, -9, 62), f.y - (close ? 2.4 : 6.5) * push, close ? 1.9 : 4.6], at: [f.x, f.y + (close ? 0 : 1.2), 0.9 + f.z * 0.3], fov: 0.58 };
    },
  };
}

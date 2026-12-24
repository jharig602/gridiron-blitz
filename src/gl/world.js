import { FIELD, STADIUM as S } from '../tuning.js';
import { mulberry32 } from '../core/rng.js';
import { lerp } from '../core/mathx.js';
import { PropBuilder } from './mesh.js';
import { TEAMS } from '../data/teams.js';
import { lum } from './paint.js';

/**
 * THE BOWL. One cross-section — wall, lower deck, facade, upper deck, roof — swept round a rounded
 * rectangle, so there is a real stadium on every side of the field and a replay can be shot from
 * anywhere in it. Same dimensions in tuning.js the 2D stands are built from.
 */

const X0 = -S.SIDE_GAP;
const X1 = FIELD.WIDTH + S.SIDE_GAP;
const Y0 = FIELD.Y_MIN - S.END_GAP;
const Y1 = FIELD.Y_MAX + S.END_GAP;
const CORNER = 10;

const LOWER_DEPTH = S.LOWER_ROWS * S.LOWER_RUN;
const UPPER_AT = LOWER_DEPTH - 3;
const LOWER_TOP = S.WALL_H + S.LOWER_ROWS * S.LOWER_RISE;
export const UPPER_Z = LOWER_TOP + S.FACADE_H;
const UPPER_DEPTH = S.UPPER_ROWS * S.UPPER_RUN;
const TOP_Z = UPPER_Z + S.UPPER_ROWS * S.UPPER_RISE;
const ROOF_Z = TOP_Z + 4.5;
export const BOARD = { y: Y1 + 20, x0: FIELD.WIDTH / 2 - 14, x1: FIELD.WIDTH / 2 + 14, z0: 25.4, z1: 36.3 };

/** The video boards: one hung in each far corner, turned in toward the middle, clear of the score bar. */
export const VIDEO = [-1, 1].map((s) => {
  const c = [FIELD.WIDTH / 2 + s * 40, Y1 - 4];
  const a = s * 0.3;                         // turned toward midfield
  const half = 10.5;
  return { s, z0: 19.4, z1: 28.3, strip: 1.7, a: [c[0] - Math.cos(a) * half, c[1] + Math.sin(a) * half], b: [c[0] + Math.cos(a) * half, c[1] - Math.sin(a) * half], back: [Math.sin(a), Math.cos(a)] };
});

/** The ring `d` yards outside the field-level wall, as points with outward normals and arc length. */
function ringAt(d, arcSteps = 9) {
  const r = CORNER + d;
  const pts = [];
  const add = (x, y, nx, ny, near) => pts.push({ x, y, nx, ny, near });
  const straight = (ax, ay, bx, by, nx, ny, n, near) => {
    for (let i = 0; i <= n; i++) add(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, nx, ny, near);
  };
  const arc = (cx, cy, a0, near) => {
    for (let i = 1; i < arcSteps; i++) {
      const a = a0 + ((i / arcSteps) * Math.PI) / 2;
      add(cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.cos(a), Math.sin(a), near);
    }
  };
  const xl = X0 + CORNER, xr = X1 - CORNER, yl = Y0 + CORNER, yh = Y1 - CORNER;
  straight(X1 + d, yl, X1 + d, yh, 1, 0, 14, false);
  arc(xr, yh, 0, false);
  straight(xr, Y1 + d, xl, Y1 + d, 0, 1, 6, false);
  arc(xl, yh, Math.PI / 2, false);
  straight(X0 - d, yh, X0 - d, yl, -1, 0, 14, false);
  arc(xl, yl, Math.PI, true);
  straight(xl, Y0 - d, xr, Y0 - d, 0, -1, 6, true);
  arc(xr, yl, Math.PI * 1.5, true);
  add(X1 + d, yl, 1, 0, true);
  let s = 0;
  pts.forEach((p, i) => { if (i) s += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y); p.s = s; });
  return pts;
}

const at = (ring, s) => {
  let i = 1;
  while (i < ring.length - 1 && ring[i].s < s) i++;
  const a = ring[i - 1], b = ring[i];
  const k = (s - a.s) / Math.max(1e-6, b.s - a.s);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, nx: a.nx + (b.nx - a.nx) * k, ny: a.ny + (b.ny - a.ny) * k, near: a.near || b.near };
};

/** Concrete and steel. `far` is everything but the end behind the camera; `near` is that end. */
export function buildBowl() {
  const far = new PropBuilder();
  const near = new PropBuilder();
  const sweep = (d0, z0, d1, z1, col) => {
    const a = ringAt(d0);
    const b = ringAt(d1);
    for (let i = 0; i + 1 < a.length; i++) {
      const o = a[i].near || a[i + 1].near ? near : far;
      o.quad([a[i].x, a[i].y, z0], [b[i].x, b[i].y, z1], [b[i + 1].x, b[i + 1].y, z1], [a[i + 1].x, a[i + 1].y, z0], col);
    }
  };
  const step = [0.16, 0.17, 0.2];
  const riser = [0.1, 0.105, 0.125];
  for (let r = 0; r < S.LOWER_ROWS; r++) {
    const d = r * S.LOWER_RUN;
    const z = S.WALL_H + r * S.LOWER_RISE;
    sweep(d, z, d + S.LOWER_RUN, z, step);
    sweep(d + S.LOWER_RUN, z, d + S.LOWER_RUN, z + S.LOWER_RISE, riser);
  }
  // Under the overhang: the concourse, dark, with the lit glass of the boxes above it.
  sweep(LOWER_DEPTH, LOWER_TOP, LOWER_DEPTH, UPPER_Z + 2, [0.05, 0.055, 0.07]);
  sweep(LOWER_DEPTH, LOWER_TOP + 0.6, UPPER_AT, LOWER_TOP + 0.9, [0.08, 0.085, 0.1]);
  sweep(UPPER_AT, LOWER_TOP + 0.9, UPPER_AT, LOWER_TOP + 1.15, [0.3, 0.31, 0.34]);
  sweep(UPPER_AT, UPPER_Z + 0.0, UPPER_AT, UPPER_Z + 0.55, [0.22, 0.23, 0.26]);
  for (let r = 0; r < S.UPPER_ROWS; r++) {
    const d = UPPER_AT + r * S.UPPER_RUN;
    const z = UPPER_Z + r * S.UPPER_RISE;
    sweep(d, z, d + S.UPPER_RUN, z, step);
    sweep(d + S.UPPER_RUN, z, d + S.UPPER_RUN, z + S.UPPER_RISE, riser);
  }
  const back = UPPER_AT + UPPER_DEPTH;
  sweep(back, TOP_Z, back, ROOF_Z, [0.07, 0.075, 0.09]);
  sweep(back, ROOF_Z, back - 11, ROOF_Z - 1.2, [0.09, 0.095, 0.115]);
  sweep(back - 11, ROOF_Z - 1.2, back - 11, ROOF_Z - 0.2, [0.26, 0.27, 0.3]);
  sweep(back - 11, ROOF_Z - 0.2, back + 1, ROOF_Z + 1.2, [0.16, 0.165, 0.19]);

  // Grass-level: a dark apron so there is no seam under the wall.
  // The big screen's housing.
  far.box([BOARD.x0 - 0.8, BOARD.y, BOARD.z0 - 0.8], [BOARD.x1 + 0.8, BOARD.y + 1.6, BOARD.z1 + 0.8], [0.06, 0.065, 0.08]);
  for (const x of [BOARD.x0 + 4, BOARD.x1 - 4]) far.box([x - 0.2, BOARD.y + 0.5, BOARD.z1], [x + 0.2, BOARD.y + 0.9, BOARD.z1 + 6], [0.16, 0.17, 0.2]);

  for (const v of VIDEO) {
    const o = 0.7;
    const d = [(v.b[0] - v.a[0]) / 21, (v.b[1] - v.a[1]) / 21];
    const A = [v.a[0] - d[0] * o, v.a[1] - d[1] * o];
    const B = [v.b[0] + d[0] * o, v.b[1] + d[1] * o];
    const col = [0.06, 0.065, 0.08];
    const p = (q, z, k) => [q[0] + v.back[0] * k, q[1] + v.back[1] * k, z];
    const [l, h] = [v.z0 - v.strip - o, v.z1 + o];
    far.quad(p(A, l, 0), p(B, l, 0), p(B, h, 0), p(A, h, 0), col);
    far.quad(p(B, l, 1.4), p(A, l, 1.4), p(A, h, 1.4), p(B, h, 1.4), col);
    far.quad(p(A, l, 1.4), p(B, l, 1.4), p(B, l, 0), p(A, l, 0), col);
    far.quad(p(A, l, 1.4), p(A, l, 0), p(A, h, 0), p(A, h, 1.4), col);
    far.quad(p(B, l, 0), p(B, l, 1.4), p(B, h, 1.4), p(B, h, 0), col);
    for (const k of [0.2, 0.8]) far.tube([[lerp(A[0], B[0], k), lerp(A[1], B[1], k), h], [lerp(A[0], B[0], k), lerp(A[1], B[1], k), h + 14]], 0.12, [0.16, 0.17, 0.2], 6);
  }

  // The benches, coolers and pylons.
  const steel = [0.55, 0.57, 0.6];
  for (const [x, s] of [[-4.6, -1], [FIELD.WIDTH + 4.6, 1]]) {
    for (let y = 30; y < 70; y += 7) {
      far.box([x - 0.25, y, 0.42], [x + 0.25, y + 5.6, 0.5], steel);
      far.box([x + s * 0.3 - 0.04, y, 0.5], [x + s * 0.3 + 0.04, y + 5.6, 0.95], steel);
      far.box([x - 0.2, y + 0.4, 0], [x + 0.2, y + 0.5, 0.42], [0.3, 0.3, 0.32]);
      far.box([x - 0.2, y + 5.1, 0], [x + 0.2, y + 5.2, 0.42], [0.3, 0.3, 0.32]);
    }
    for (const y of [28.6, 71.2]) {
      far.box([x - 0.3, y, 0.35], [x + 0.3, y + 1.3, 0.45], [0.3, 0.3, 0.32]);
      for (const q of [0.1, 0.7]) far.box([x - 0.22, y + q, 0.45], [x + 0.22, y + q + 0.44, 1.05], [0.95, 0.42, 0.06]);
    }
  }
  for (const x of [0, FIELD.WIDTH]) for (const y of [-10, 0, 100, 110]) far.box([x - 0.08, y - 0.08, 0], [x + 0.08, y + 0.08, 0.5], [1, 0.4, 0.04]);
  return { far: far.build(), near: near.build() };
}

/** Quads with a texture: the field wall, the ribbon board and the big screen. */
export function buildScreens() {
  const strip = (d, z0, z1, tile) => {
    const r = ringAt(d);
    const far = [];
    const near = [];
    for (let i = 0; i + 1 < r.length; i++) {
      const a = r[i], b = r[i + 1];
      const o = a.near || b.near ? near : far;
      const v = (p, z, t) => [p.x - p.nx * 0.03, p.y - p.ny * 0.03, z, -p.s / tile, t];
      o.push(...v(a, z0, 1), ...v(b, z0, 1), ...v(b, z1, 0), ...v(a, z0, 1), ...v(b, z1, 0), ...v(a, z1, 0));
    }
    return { far: new Float32Array(far), near: new Float32Array(near) };
  };
  // Video is drawn by the GPU, so its picture is the other way up from a painted canvas.
  const panel = (lo, hi, flip) => new Float32Array(VIDEO.flatMap((v) => {
    const k = 0.04;
    const p = (q, z, u, t) => [q[0] - v.back[0] * k, q[1] - v.back[1] * k, z, u, flip ? 1 - t : t];
    const [l, h] = [lo(v), hi(v)];
    return [...p(v.a, l, 0, 1), ...p(v.b, l, 1, 1), ...p(v.b, h, 1, 0), ...p(v.a, l, 0, 1), ...p(v.b, h, 1, 0), ...p(v.a, h, 0, 0)];
  }));
  const { x0, x1, y, z0, z1 } = BOARD;
  const q = (x, z, u, v) => [x, y - 0.02, z, u, v];
  return {
    wall: strip(0, 0, S.WALL_H, 48),
    video: panel((v) => v.z0, (v) => v.z1, true),
    caption: panel((v) => v.z0 - v.strip, (v) => v.z0, false),
    ribbon: strip(UPPER_AT, LOWER_TOP + 1.15, UPPER_Z, 130),
    board: new Float32Array([...q(x0, z0, 0, 1), ...q(x1, z0, 1, 1), ...q(x1, z1, 1, 0), ...q(x0, z0, 0, 1), ...q(x1, z1, 1, 0), ...q(x0, z1, 0, 0)]),
  };
}

/** Where the floodlights hang, for the glow sprites. */
export function lightRig() {
  const back = UPPER_AT + UPPER_DEPTH - 11.05;
  const ring = ringAt(back);
  const total = ring[ring.length - 1].s;
  const out = [];
  const n = Math.round(total / 13);
  for (let i = 0; i < n; i++) {
    const p = at(ring, ((i + 0.5) / n) * total);
    for (const o of [-1.7, 0, 1.7]) out.push({ x: p.x - p.ny * o, y: p.y + p.nx * o, z: ROOF_Z - 0.7, near: p.near });
  }
  return out;
}

/** One fan: x, z, part. Part 0 body, 1 head, 2 arms. */
export function fanMesh() {
  const v = [];
  const fan = (pts, part) => { for (let i = 1; i + 1 < pts.length; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) v.push(p[0], p[1], part); };
  fan([[-0.2, 0], [0.2, 0], [0.25, 0.48], [0.11, 0.62], [-0.11, 0.62], [-0.25, 0.48]], 0);
  const head = [];
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + 0.2; head.push([Math.cos(a) * 0.105, 0.745 + Math.sin(a) * 0.128]); }
  fan(head, 1);
  for (const s of [-1, 1]) fan([[0.2 * s, 0.44], [0.27 * s, 0.5], [0.36 * s, 1.0], [0.27 * s, 1.02]], 2);
  return new Float32Array(v);
}

const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const STREET = ['#3d4654', '#5a4a3e', '#6f7680', '#2c3340', '#8a8378', '#46524a', '#735b57', '#9aa3ad', '#39313f', '#b9b4a8'].map(hexRgb);

/**
 * Everybody in the building. Mostly the home side's colours, a block of visitors behind their own
 * bench, and the rest in coats. Eight floats a head.
 */
export function buildCrowd(homeIdx, awayIdx, fill = 1) {
  const rnd = mulberry32(9001 + homeIdx * 41);
  const pal = (t) => {
    const c = [t.color, t.endzone, t.accent].map(hexRgb);
    return lum(t.color) < 0.1 ? [c[2], c[0], c[2]] : c;
  };
  const home = pal(TEAMS[homeIdx]);
  const away = pal(TEAMS[awayIdx]);
  const far = [];
  const near = [];
  const deck = (rows, d0, run, z0, rise, seed) => {
    for (let r = 0; r < rows; r++) {
      const ring = ringAt(d0 + (r + 0.62) * run, 9);
      const total = ring[ring.length - 1].s;
      const z = z0 + r * rise;
      let s = rnd() * 0.6;
      while (s < total) {
        const p = at(ring, s);
        s += 0.6 + rnd() * 0.12;
        // Aisles run straight up the deck, so they are keyed off the wall and not the row.
        const key = Math.abs(p.nx) > 0.9 ? p.y : Math.abs(p.ny) > 0.9 ? p.x : Math.atan2(p.ny, p.nx) * 26;
        if ((((key + seed) % 16) + 16) % 16 < 1.15) continue;
        if (rnd() > S.OCCUPANCY * fill) continue;
        const visitors = p.x > X1 && p.y > 18 && p.y < 44 && seed;
        const q = rnd();
        const set = visitors ? away : home;
        const c = q < (visitors ? 0.8 : 0.56) ? set[q < 0.34 ? 0 : q < 0.46 ? 1 : 2] : STREET[Math.floor(rnd() * STREET.length)];
        const k = 0.72 + rnd() * 0.36;
        const o = p.near ? near : far;
        o.push(p.x + (rnd() - 0.5) * 0.12, p.y + (rnd() - 0.5) * 0.12, z, rnd() * 50 + (visitors ? 128 : 0), c[0] * k, c[1] * k, c[2] * k, rnd() < 0.62 ? rnd() * 0.35 : 0.5 + rnd() * 0.5);
      }
    }
  };
  deck(S.LOWER_ROWS, 0, S.LOWER_RUN, S.WALL_H, S.LOWER_RISE, 3);
  deck(S.UPPER_ROWS, UPPER_AT, S.UPPER_RUN, UPPER_Z, S.UPPER_RISE, 0);
  return { far: new Float32Array(far), near: new Float32Array(near) };
}

/** One goalpost, standing on the end line at y = 0 and facing the field at -y. */
export function buildPost() {
  const b = new PropBuilder();
  const yellow = [0.98, 0.78, 0.07];
  const cx = FIELD.WIDTH / 2;
  const h = S.POST_WIDTH / 2;
  const back = S.GOOSENECK_BACK + 0.9;
  const z = S.CROSSBAR_Z;
  b.tube([[cx, back, 0], [cx, back, z * 0.62], [cx, back - 0.12, z * 0.82], [cx, back - 0.5, z * 0.96], [cx, back - 1, z], [cx, 0, z]], S.SUPPORT_THICK / 2 + 0.02, yellow, 14);
  b.tube([[cx - h, 0, z], [cx, 0, z], [cx + h, 0, z]], 0.095, yellow, 12);
  for (const s of [-1, 1]) b.tube([[cx + s * h, 0, z - 0.09], [cx + s * h, 0, z + 5], [cx + s * h, 0, z + S.UPRIGHT_H]], 0.075, yellow, 12);
  // The pad round the base.
  b.tube([[cx, back, 0], [cx, back, 2]], 0.42, [0.1, 0.12, 0.2], 16);
  return b.build();
}

export const SKY_DOME = (() => {
  const v = [];
  const P = (t, a) => [Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), Math.cos(t)];
  const L = 10, M = 24;
  for (let i = 0; i < L; i++) {
    for (let j = 0; j < M; j++) {
      const t0 = (i / L) * 1.75, t1 = ((i + 1) / L) * 1.75;
      const a0 = (j / M) * Math.PI * 2, a1 = ((j + 1) / M) * Math.PI * 2;
      v.push(...P(t0, a0), ...P(t1, a0), ...P(t0, a1), ...P(t0, a1), ...P(t1, a0), ...P(t1, a1));
    }
  }
  return new Float32Array(v);
})();

/** Light, sky and air for the three times of day a game is played at. */
export const MOODS = {
  night: {
    sun: [-0.34, -0.52, 0.78], sunCol: [2.5, 2.5, 2.45], fill: [0.4, 0.72, 0.56], fillCol: [0.95, 1.02, 1.2],
    sky: [0.36, 0.41, 0.52], ground: [0.1, 0.17, 0.1], fog: [0.02, 0.028, 0.045, 0.0018], crowd: [0.5, 0.52, 0.6],
    top: [0.008, 0.012, 0.03], mid: [0.02, 0.032, 0.07], low: [0.075, 0.09, 0.14], stars: 1, cloud: 0, lamps: 1,
  },
  dusk: {
    sun: [-0.62, -0.42, 0.5], sunCol: [2.7, 2.05, 1.5], fill: [0.5, 0.66, 0.5], fillCol: [0.85, 0.8, 1.05],
    sky: [0.5, 0.44, 0.55], ground: [0.14, 0.17, 0.1], fog: [0.13, 0.1, 0.13, 0.0011], crowd: [0.72, 0.6, 0.58],
    top: [0.09, 0.12, 0.3], mid: [0.45, 0.28, 0.4], low: [0.98, 0.55, 0.28], stars: 0.2, cloud: 0.25, lamps: 0.75,
  },
  day: {
    sun: [0.46, -0.44, 0.77], sunCol: [3.05, 2.9, 2.55], fill: [-0.5, 0.6, 0.5], fillCol: [0.42, 0.5, 0.66],
    sky: [0.6, 0.7, 0.88], ground: [0.17, 0.23, 0.12], fog: [0.38, 0.5, 0.64, 0.0008], crowd: [1.15, 1.12, 1.08],
    top: [0.16, 0.36, 0.72], mid: [0.36, 0.58, 0.86], low: [0.72, 0.82, 0.92], stars: 0, cloud: 0.9, lamps: 0.12,
  },
  // Indoors, for the halftime desk.
  studio: {
    sun: [0.32, -0.72, 0.62], sunCol: [1.9, 1.85, 1.75], fill: [-0.7, -0.3, 0.45], fillCol: [0.62, 0.68, 0.85],
    sky: [0.3, 0.32, 0.4], ground: [0.12, 0.12, 0.16], fog: [0, 0, 0, 0], crowd: [1, 1, 1],
    top: [0.01, 0.015, 0.03], mid: [0.01, 0.015, 0.03], low: [0.01, 0.015, 0.03], stars: 0, cloud: 0, lamps: 0,
  },
};

/** Under a roof there is one light, all day and all night. */
const INDOORS = {
  ...MOODS.night, sun: [-0.2, -0.36, 0.91], sunCol: [2.35, 2.35, 2.3], fillCol: [1.05, 1.08, 1.15], sky: [0.46, 0.49, 0.56],
  fog: [0.06, 0.065, 0.08, 0.0012], crowd: [0.62, 0.62, 0.66], top: [0.2, 0.22, 0.26], mid: [0.13, 0.145, 0.175], low: [0.05, 0.056, 0.07], stars: 0,
};
const airs = new Map();
/** The light of `mood` in weather `w`: clouds take the sun, rain takes the distance, snow lights it from below. */
export function moodOf(mood, w) {
  const M = MOODS[mood] || MOODS.night;
  if (!w || w.kind === 'clear' || mood === 'studio') return M;
  // It moves all game, so in hundredths: nobody can see a step that size.
  const amt = Math.round(w.amount * 100) / 100;
  const key = `${mood}|${w.kind}|${amt}`;
  let out = airs.get(key);
  if (out) return out;
  if (w.kind === 'dome') {
    // Daylight comes through the panels.
    const glow = mood === 'night' ? 1 : mood === 'dusk' ? 1.7 : 2.6;
    out = { ...INDOORS, top: INDOORS.top.map((q) => q * glow), mid: INDOORS.mid.map((q) => q * glow), roof: 1 };
  } else {
    const a = amt;
    const fog = w.kind === 'fog';
    const lit = mood === 'night';
    const falling = w.kind !== 'clouds' && !fog;
    const grey = (c, k, to) => { const l = (c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15) * to; return [c[0] + (l * 0.97 - c[0]) * k, c[1] + (l - c[1]) * k, c[2] + (l * 1.07 - c[2]) * k]; };
    const snow = w.kind === 'snow';
    const sun = lit ? (falling ? 0.94 - 0.24 * a : 1) : 1 - (falling ? 0.66 : fog ? 0.5 : 0.36) * (0.4 + 0.6 * a);
    const dim = falling && !snow ? 0.74 - 0.3 * a : 0.86;
    out = {
      ...M,
      sunCol: grey(M.sunCol, lit ? 0 : 0.8, 1).map((q) => q * sun),
      fillCol: M.fillCol.map((q) => q * (snow ? 1.2 : 1)),
      sky: grey(M.sky, 0.6, 1).map((q) => q * (lit ? 1 : 1.12) * (snow ? 1.15 : 1)),
      crowd: M.crowd.map((q) => q * (lit ? 0.95 : 0.8)),
      top: grey(M.top, 0.9, lit ? 1.6 : dim * 1.25), mid: grey(M.mid, 0.9, lit ? 1.5 : dim), low: grey(M.low, 0.85, lit ? 1.4 : dim),
      stars: 0, cloud: lit ? 0.12 : 0.55, cover: fog ? 1 : 0.5 + 0.5 * a, lamps: Math.max(M.lamps, falling || fog ? 0.95 : 0.4),
      fog: [...(lit ? (fog ? [0.17, 0.19, 0.225] : snow ? [0.12, 0.135, 0.165] : [0.06, 0.07, 0.095]) : fog ? [0.5, 0.535, 0.57] : snow ? [0.52, 0.55, 0.6] : [0.3, 0.34, 0.39]).map((q) => q * (mood === 'dusk' ? 0.62 : 1)),  (fog ? 0.006 + 0.011 * a : snow ? 0.0014 + 0.0062 * a * a : falling ? 0.0012 + 0.0062 * a * a : M.fog[3] * 1.2)],
    };
  }
  if (airs.size > 400) airs.clear();
  airs.set(key, out);
  return out;
}

/**
 * Where the signs are held up: the front half of the lower deck, all the way round, spaced so no
 * two are on top of each other. Each is a board big enough to read, tilted at the field.
 * `cells` is how many different signs there are to hand out; nobody has the same one.
 */
export const SIGN_GRID = { cols: 5, rows: 14 };
export function buildSigns(homeIdx, cells) {
  const rnd = mulberry32(511 + homeIdx * 17);
  const far = [];
  const near = [];
  const spots = [];
  let n = 0;
  const order = [...Array(cells).keys()];
  for (let i = cells - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const total = ringAt(0).at(-1).s;
  for (let i = 0; i < cells; i++) {
    const row = 1 + Math.floor(rnd() * 8);
    const ring = ringAt((row + 0.4) * S.LOWER_RUN);
    const s = (((i + 0.2 + rnd() * 0.6) / cells) % 1) * ring[ring.length - 1].s;
    const p = at(ring, s);
    const z = S.WALL_H + row * S.LOWER_RISE + 1.35;
    const w = 1.25 + rnd() * 0.3;
    const h = w * 0.5;
    const tilt = (rnd() - 0.5) * 0.24;
    const t = [p.ny, -p.nx];                     // along the row
    const lean = 0.18;
    const c = order[n++];
    const u0 = (c % SIGN_GRID.cols) / SIGN_GRID.cols;
    const v0 = Math.floor(c / SIGN_GRID.cols) / SIGN_GRID.rows;
    const du = 1 / SIGN_GRID.cols;
    const dv = 1 / SIGN_GRID.rows;
    const corner = (a, b) => {
      const x = a * Math.cos(tilt) - b * Math.sin(tilt);
      const y = a * Math.sin(tilt) + b * Math.cos(tilt);
      return [p.x + t[0] * x + p.nx * y * lean, p.y + t[1] * x + p.ny * y * lean, z + h + y, u0 + ((a / w + 1) / 2) * du, v0 + ((1 - b / h) / 2) * dv];
    };
    const q = [corner(-w, -h), corner(w, -h), corner(w, h), corner(-w, h)];
    (p.near ? near : far).push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
    spots.push({ x: p.x, y: p.y, z: z + h, nx: p.nx, ny: p.ny, near: p.near });
  }
  void total;
  return { far: new Float32Array(far), near: new Float32Array(near), spots };
}

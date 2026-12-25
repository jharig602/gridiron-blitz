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

/**
 * THE OPEN END. A stadium without a roof has only `OPEN_ROWS` rows at the far end, so there is sky over
 * the football on every play: the weather, the sunset and the city are up there. Under a roof the bowl
 * goes all the way round. `GAP` is which points of the ring that is.
 */
const GAP = [18, 34];
const OPEN_ROWS = 10;
export const OPEN_END = { y: Y1 + OPEN_ROWS * S.LOWER_RUN, z: S.WALL_H + OPEN_ROWS * S.LOWER_RISE + 0.9 };
/** The masts that stand behind it, and the two that carry the video boards. */
const MASTS = [-15, 8, 45, 68].map((x, i) => ({ x, y: OPEN_END.y + 6, z: i % 3 ? 15.2 : 17.4 }));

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
  // The far end, from halfway round one corner to halfway round the other. Outdoors it is open.
  pts.forEach((p, i) => { p.gap = i >= GAP[0] && i <= GAP[1]; });
  let s = 0;
  pts.forEach((p, i) => { if (i) s += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y); p.s = s; });
  return pts;
}

const at = (ring, s) => {
  let i = 1;
  while (i < ring.length - 1 && ring[i].s < s) i++;
  const a = ring[i - 1], b = ring[i];
  const k = (s - a.s) / Math.max(1e-6, b.s - a.s);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, nx: a.nx + (b.nx - a.nx) * k, ny: a.ny + (b.ny - a.ny) * k, near: a.near || b.near, gap: a.gap && b.gap };
};

/** Concrete and steel. `far` is everything but the end behind the camera; `near` is that end. */
export function buildBowl(open = false, glass = false) {
  const far = new PropBuilder();
  const near = new PropBuilder();
  const sweep = (d0, z0, d1, z1, col, low = false) => {
    const a = ringAt(d0);
    const b = ringAt(d1);
    for (let i = 0; i + 1 < a.length; i++) {
      if (open && !low && a[i].gap && a[i + 1].gap) continue;
      const o = a[i].near || a[i + 1].near ? near : far;
      o.quad([a[i].x, a[i].y, z0], [b[i].x, b[i].y, z1], [b[i + 1].x, b[i + 1].y, z1], [a[i + 1].x, a[i + 1].y, z0], col);
    }
  };
  const step = [0.16, 0.17, 0.2];
  const riser = [0.1, 0.105, 0.125];
  for (let r = 0; r < S.LOWER_ROWS; r++) {
    const d = r * S.LOWER_RUN;
    const z = S.WALL_H + r * S.LOWER_RISE;
    sweep(d, z, d + S.LOWER_RUN, z, step, r < OPEN_ROWS);
    sweep(d + S.LOWER_RUN, z, d + S.LOWER_RUN, z + S.LOWER_RISE, riser, r < OPEN_ROWS - 1);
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
  if (open) {
    // Where the bowl stops: its cut ends, and the rail along the top of the low stand.
    const wall = [0.19, 0.2, 0.225];
    for (const i of GAP) {
      const cut = (d0, d1, lo, hi0, hi1) => { const [p, q] = [ringAt(d0)[i], ringAt(d1)[i]]; far.quad([p.x, p.y, lo], [q.x, q.y, lo], [q.x, q.y, hi1], [p.x, p.y, hi0], wall); };
      const zl = (r) => S.WALL_H + r * S.LOWER_RISE;
      cut(OPEN_ROWS * S.LOWER_RUN, LOWER_DEPTH, 0, zl(OPEN_ROWS), LOWER_TOP);
      cut(UPPER_AT, back, LOWER_TOP - 1, UPPER_Z, TOP_Z);
      cut(back - 11, back, TOP_Z - 3, ROOF_Z, ROOF_Z + 1);
      cut(LOWER_DEPTH, back, 0, LOWER_TOP, LOWER_TOP);
    }
    const r = ringAt(OPEN_ROWS * S.LOWER_RUN);
    for (let i = GAP[0]; i < GAP[1]; i++) {
      const [a, b] = [r[i], r[i + 1]];
      far.quad([a.x, a.y, 0], [b.x, b.y, 0], [b.x, b.y, OPEN_END.z], [a.x, a.y, OPEN_END.z], [0.14, 0.15, 0.175]);
    }
    if (!glass) for (const m of MASTS) {
      far.tube([[m.x, m.y, 0], [m.x, m.y, m.z + 3]], 0.26, [0.3, 0.31, 0.34], 8);
      far.box([m.x - 2.7, m.y - 0.05, m.z - 0.3], [m.x + 2.7, m.y + 0.35, m.z + 3.1], [0.13, 0.135, 0.155]);
    }
    for (const v of VIDEO) for (const k of [0.12, 0.88]) {
      const [x, y] = [lerp(v.a[0], v.b[0], k) + v.back[0] * 0.8, lerp(v.a[1], v.b[1], k) + v.back[1] * 0.8];
      far.tube([[x, y, 0], [x, y, v.z0]], 0.34, [0.2, 0.21, 0.24], 8);
    }
  }
  sweep(back, TOP_Z, back, ROOF_Z, [0.07, 0.075, 0.09]);
  // Under glass the rim goes all the way round, to hang the lights from and to hold the roof up.
  sweep(back, ROOF_Z, back - 11, ROOF_Z - 1.2, [0.09, 0.095, 0.115], glass);
  sweep(back - 11, ROOF_Z - 1.2, back - 11, ROOF_Z - 0.2, [0.26, 0.27, 0.3], glass);
  sweep(back - 11, ROOF_Z - 0.2, back + 1, ROOF_Z + 1.2, [0.16, 0.165, 0.19], glass);
  if (glass) {
    // The bones of it: arches over the field, and posts up the end wall.
    const steel = [0.42, 0.44, 0.48];
    for (let y = VAULT.y0; y <= VAULT.y1 + 0.1; y += (VAULT.y1 - VAULT.y0) / 9) {
      const arch = [];
      for (let i = 0; i <= 18; i++) { const x = lerp(VAULT.x0, VAULT.x1, i / 18); arch.push([x, y, vaultZ(x) - 0.4]); }
      far.tube(arch, 0.38, steel, 6);
    }
    for (const k of [0.2, 0.4, 0.6, 0.8]) { const x = lerp(VAULT.x0, VAULT.x1, k); far.tube([[x, VAULT.y0, vaultZ(x) - 0.4], [x, VAULT.y1, vaultZ(x) - 0.4]], 0.24, steel, 6); }
    const w = ringAt(back - 0.8);
    for (let i = GAP[0]; i <= GAP[1]; i++) far.tube([[w[i].x, w[i].y, 0], [w[i].x, w[i].y, ROOF_Z]], 0.2, steel, 6);
    for (const z of [OPEN_END.z + 4.5, OPEN_END.z + 14]) far.tube(w.slice(GAP[0], GAP[1] + 1).map((q) => [q.x, q.y, z]), 0.15, steel, 6);
  }

  // Grass-level: a dark apron so there is no seam under the wall.
  // The big screen's housing.
  if (!open) far.box([BOARD.x0 - 0.8, BOARD.y, BOARD.z0 - 0.8], [BOARD.x1 + 0.8, BOARD.y + 1.6, BOARD.z1 + 0.8], [0.06, 0.065, 0.08]);
  if (!open) for (const x of [BOARD.x0 + 4, BOARD.x1 - 4]) far.box([x - 0.2, BOARD.y + 0.5, BOARD.z1], [x + 0.2, BOARD.y + 0.9, BOARD.z1 + 6], [0.16, 0.17, 0.2]);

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
    if (!open) for (const k of [0.2, 0.8]) far.tube([[lerp(A[0], B[0], k), lerp(A[1], B[1], k), h], [lerp(A[0], B[0], k), lerp(A[1], B[1], k), h + 14]], 0.12, [0.16, 0.17, 0.2], 6);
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

/** The glass roof: a shallow barrel over the hole in the ring. */
const VAULT = { x0: X0 - (UPPER_AT + UPPER_DEPTH - 10.5), x1: X1 + (UPPER_AT + UPPER_DEPTH - 10.5), y0: Y0 - (UPPER_AT + UPPER_DEPTH - 10.5), y1: Y1 + (UPPER_AT + UPPER_DEPTH - 10.5) };
const vaultZ = (x) => { const t = (2 * (x - VAULT.x0)) / (VAULT.x1 - VAULT.x0) - 1; return ROOF_Z - 0.4 + 12 * (1 - t * t); };
/** Where outdoors starts, past the glass wall. */
export const GLASS_Y = Y1 + UPPER_AT + UPPER_DEPTH;

/** The panes: position, normal, and (across, up, 0 for wall or 1 for roof) in yards. */
export function buildGlass() {
  const v = [];
  const quad = (a, b, c, d, n, uv, kind) => { for (const i of [0, 1, 2, 0, 2, 3]) v.push(...[a, b, c, d][i], ...n, ...uv[i], kind); };
  const r = ringAt(UPPER_AT + UPPER_DEPTH - 0.5);
  for (let i = GAP[0]; i < GAP[1]; i++) {
    const [a, b] = [r[i], r[i + 1]];
    const top = ROOF_Z - 0.4;
    quad([a.x, a.y, 0], [b.x, b.y, 0], [b.x, b.y, top], [a.x, a.y, top], [-(a.nx + b.nx) / 2, -(a.ny + b.ny) / 2, 0], [[a.s, 0], [b.s, 0], [b.s, top], [a.s, top]], 0);
  }
  const N = 18;
  for (let i = 0; i < N; i++) {
    const [xa, xb] = [lerp(VAULT.x0, VAULT.x1, i / N), lerp(VAULT.x0, VAULT.x1, (i + 1) / N)];
    const [za, zb] = [vaultZ(xa), vaultZ(xb)];
    const l = Math.hypot(xb - xa, zb - za);
    quad([xa, VAULT.y0, za], [xb, VAULT.y0, zb], [xb, VAULT.y1, zb], [xa, VAULT.y1, za], [(zb - za) / l, 0, -(xb - xa) / l], [[xa, VAULT.y0], [xb, VAULT.y0], [xb, VAULT.y1], [xa, VAULT.y1]], 1);
    // The two half moons that close its ends.
    for (const y of [VAULT.y0, VAULT.y1]) quad([xa, y, ROOF_Z - 0.4], [xb, y, ROOF_Z - 0.4], [xb, y, zb], [xa, y, za], [0, y > 0 ? -1 : 1, 0], [[xa, ROOF_Z], [xb, ROOF_Z], [xb, zb], [xa, za]], 0);
  }
  return new Float32Array(v);
}

/** Quads with a texture: the field wall, the ribbon board and the big screen. */
export function buildScreens(open = false) {
  const strip = (d, z0, z1, tile, low = false) => {
    const r = ringAt(d);
    const far = [];
    const near = [];
    for (let i = 0; i + 1 < r.length; i++) {
      const a = r[i], b = r[i + 1];
      if (open && !low && a.gap && b.gap) continue;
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
    wall: strip(0, 0, S.WALL_H, 48, true),
    video: panel((v) => v.z0, (v) => v.z1, true),
    caption: panel((v) => v.z0 - v.strip, (v) => v.z0, false),
    ribbon: strip(UPPER_AT, LOWER_TOP + 1.15, UPPER_Z, 130),
    board: new Float32Array(open ? [] : [...q(x0, z0, 0, 1), ...q(x1, z0, 1, 1), ...q(x1, z1, 1, 0), ...q(x0, z0, 0, 1), ...q(x1, z1, 1, 0), ...q(x0, z1, 0, 0)]),
  };
}

/** Where the floodlights hang, for the glow sprites. */
export function lightRig(open = false, glass = false) {
  const back = UPPER_AT + UPPER_DEPTH - 11.05;
  const ring = ringAt(back);
  const total = ring[ring.length - 1].s;
  const out = [];
  const n = Math.round(total / 13);
  for (let i = 0; i < n; i++) {
    const p = at(ring, ((i + 0.5) / n) * total);
    if (open && !glass && p.gap) continue;
    for (const o of [-1.7, 0, 1.7]) out.push({ x: p.x - p.ny * o, y: p.y + p.nx * o, z: ROOF_Z - 0.7, near: p.near, bank: i });
  }
  // Two rows of lamps on each mast at the open end: these are the ones you watch come on.
  if (open && !glass) MASTS.forEach((m, i) => { for (let r = 0; r < 2; r++) for (let q = 0; q < 4; q++) out.push({ x: m.x - 1.95 + q * 1.3, y: m.y - 0.2, z: m.z + 0.45 + r * 1.75, near: false, bank: 40 + i * 5, mast: true, halo: r === 1 && q === 1 }); });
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
export function buildCrowd(homeIdx, awayIdx, fill = 1, open = false) {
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
        if (open && p.gap && (!seed || r >= OPEN_ROWS)) continue;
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
/** The rim of the roof, which is what the sun goes down behind: a box, in yards. */
export const RIM = { x0: X0 - (UPPER_AT + UPPER_DEPTH - 11), x1: X1 + (UPPER_AT + UPPER_DEPTH - 11), y0: Y0 - (UPPER_AT + UPPER_DEPTH - 11), y1: Y1 + (UPPER_AT + UPPER_DEPTH - 11), z: ROOF_Z };

/**
 * THE LIGHT AT EVERY MOMENT OF A DAY, by the numbers in game/daylight.js. `high` is the sun's height in
 * degrees; it goes down ahead and to the left, so the far stands hold the last of it. `crowd` is a fan
 * in the shade and `crowdSun` what the sun adds to one who is in it. At 0.5 the sun has gone and the
 * lamps have not come: that is as dark as it gets, and the men still have to be easy to see.
 */
const D = MOODS.day;
const LIGHT_KEYS = [
  [-1, { ...D, az: 0, crowd: [0.66, 0.68, 0.74], crowdSun: [0.52, 0.47, 0.36], glow: [1, 0.95, 0.8], glowK: 0.5, dusk: 0 }],
  [-0.05, { ...D, az: 0, sunCol: [3.1, 2.75, 2.2], crowd: [0.64, 0.65, 0.72], crowdSun: [0.56, 0.45, 0.3], glow: [1, 0.9, 0.68], glowK: 0.6, dusk: 0.05 }],
  [0, { high: 36, sunCol: [3.15, 2.72, 2.05], fill: [0.45, -0.62, 0.5], fillCol: [0.62, 0.64, 0.74], sky: [0.62, 0.68, 0.82], ground: [0.17, 0.22, 0.12], fog: [0.44, 0.5, 0.58, 0.0008], crowd: [0.64, 0.64, 0.7], crowdSun: [0.72, 0.56, 0.36], top: [0.15, 0.33, 0.68], mid: [0.38, 0.57, 0.82], low: [0.8, 0.82, 0.84], stars: 0, cloud: 0.9, lamps: 0.1, glow: [1, 0.86, 0.6], glowK: 0.7, dusk: 0.1 }],
  [0.16, { high: 23, sunCol: [3.3, 2.5, 1.5], fill: [0.45, -0.62, 0.5], fillCol: [0.72, 0.68, 0.74], sky: [0.66, 0.66, 0.76], ground: [0.18, 0.2, 0.11], fog: [0.5, 0.46, 0.44, 0.0009], crowd: [0.62, 0.59, 0.64], crowdSun: [0.95, 0.62, 0.28], top: [0.14, 0.28, 0.6], mid: [0.46, 0.55, 0.72], low: [0.94, 0.8, 0.62], stars: 0, cloud: 0.85, lamps: 0.08, glow: [1, 0.74, 0.36], glowK: 0.6, dusk: 0.45 }],
  [0.32, { high: 10, sunCol: [3.2, 1.95, 0.85], fill: [0.45, -0.62, 0.5], fillCol: [0.86, 0.72, 0.74], sky: [0.7, 0.6, 0.66], ground: [0.18, 0.17, 0.1], fog: [0.48, 0.35, 0.3, 0.001], crowd: [0.6, 0.52, 0.56], crowdSun: [1.15, 0.58, 0.16], top: [0.12, 0.2, 0.48], mid: [0.62, 0.52, 0.64], low: [1, 0.68, 0.36], stars: 0, cloud: 0.7, lamps: 0.06, glow: [1, 0.6, 0.18], glowK: 0.62, dusk: 0.85 }],
  [0.44, { high: 4.4, sunCol: [2.7, 1.2, 0.42], fill: [0.45, -0.62, 0.5], fillCol: [0.92, 0.7, 0.8], sky: [0.7, 0.55, 0.68], ground: [0.16, 0.14, 0.11], fog: [0.38, 0.24, 0.26, 0.0011], crowd: [0.55, 0.46, 0.54], crowdSun: [1.05, 0.42, 0.12], top: [0.1, 0.13, 0.36], mid: [0.5, 0.33, 0.54], low: [1, 0.5, 0.22], stars: 0.02, cloud: 0.5, lamps: 0.06, glow: [1, 0.42, 0.1], glowK: 0.6, dusk: 1 }],
  [0.5, { high: 1.2, sunCol: [0.03, 0.01, 0.005], fill: [0.45, -0.62, 0.5], fillCol: [0.94, 0.74, 0.92], sky: [0.68, 0.55, 0.74], ground: [0.14, 0.13, 0.12], fog: [0.26, 0.17, 0.24, 0.0012], crowd: [0.5, 0.42, 0.54], crowdSun: [0, 0, 0], top: [0.075, 0.09, 0.28], mid: [0.36, 0.24, 0.48], low: [0.98, 0.42, 0.24], stars: 0.08, cloud: 0.36, lamps: 0.06, glow: [1, 0.34, 0.14], glowK: 0.42, dusk: 1 }],
  [0.6, { high: -2.5, sunCol: [1.5, 1.46, 1.42], fill: [0.42, 0.2, 0.55], fillCol: [0.92, 0.84, 1.06], sky: [0.54, 0.48, 0.66], ground: [0.12, 0.14, 0.11], fog: [0.13, 0.095, 0.16, 0.0014], crowd: [0.5, 0.45, 0.58], crowdSun: [0, 0, 0], top: [0.045, 0.06, 0.2], mid: [0.17, 0.14, 0.36], low: [0.72, 0.31, 0.3], stars: 0.25, cloud: 0.2, lamps: 0.7, glow: [0.9, 0.3, 0.2], glowK: 0.25, dusk: 0.9 }],
  [0.74, { high: -8, sunCol: [2.4, 2.4, 2.35], fill: MOODS.night.fill, fillCol: [0.94, 0.96, 1.16], sky: [0.42, 0.43, 0.58], ground: [0.1, 0.16, 0.1], fog: [0.05, 0.05, 0.1, 0.0016], crowd: [0.5, 0.49, 0.6], crowdSun: [0, 0, 0], top: [0.02, 0.032, 0.11], mid: [0.08, 0.085, 0.22], low: [0.28, 0.17, 0.27], stars: 0.6, cloud: 0.08, lamps: 1, glow: [0.5, 0.2, 0.25], glowK: 0.2, dusk: 0.45 }],
  [1, { ...MOODS.night, high: -20, crowdSun: [0, 0, 0], glow: [0, 0, 0], glowK: 0, dusk: 0 }],
];
/** What is behind the open end: how much mountain, how much city, how many trees. */
const LAND = { MIN: [0, 1, 0.5], DET: [0, 1.05, 0.3], IND: [0, 0.9, 0.4], DEN: [1, 0.55, 0.3], LV: [0.7, 0.9, 0], LAV: [0.5, 0.7, 0.2], SEA: [0.9, 0.8, 0.7], VAN: [1, 0.8, 0.7], MUN: [0.85, 0.4, 0.6], RIO: [0.95, 0.6, 0.5], ARI: [0.6, 0.5, 0], TOK: [0.6, 1, 0.1], MEX: [0.8, 0.8, 0.2], SF: [0.45, 0.9, 0.3], LAR: [0.6, 0.75, 0.1], PIT: [0.4, 0.8, 0.6], TEN: [0.35, 0.6, 0.7], GB: [0.12, 0.2, 1], BUF: [0.12, 0.45, 0.8], NE: [0.25, 0.3, 1], NYS: [0.05, 1.25, 0.1], NYE: [0.05, 1.25, 0.1], CHI: [0, 1.25, 0.1], CAR: [0.3, 0.7, 0.8], MAD: [0.5, 0.6, 0.2], LDN: [0.08, 0.9, 0.4], TOR: [0.05, 1.1, 0.2] };
export const landOf = (i) => [...(LAND[TEAMS[i].abbr] || [0.15, 0.75, 0.5]), (i * 7.31) % 50];

const mixOf = (a, b, k) => (typeof a === 'number' ? a + (b - a) * k : a.map((q, i) => q + (b[i] - q) * k));
/** Down the field and a little to the left, out over the open end, where everybody can see it. */
const WEST = [-0.242, 0.97];
export function lightAt(t) {
  let i = 1;
  while (i < LIGHT_KEYS.length - 1 && LIGHT_KEYS[i][0] <= t) i++;
  const [ta, A] = LIGHT_KEYS[i - 1];
  const [tb, B] = LIGHT_KEYS[i];
  const k = Math.min(1, Math.max(0, (t - ta) / (tb - ta)));
  const M = {};
  for (const key in B) if (key in A && key !== 'sun') M[key] = mixOf(A[key], B[key], k);
  if (t < 0) {
    // One o'clock: high, over the near right corner, and leaning down as the afternoon goes.
    const h = lerp(0.88, 0.6, t + 1);
    M.sun = M.disc = [D.sun[0] * (1.35 - h), D.sun[1] * (1.35 - h), h];
  } else {
    const e = (M.high * Math.PI) / 180;
    M.disc = [WEST[0] * Math.cos(e), WEST[1] * Math.cos(e), Math.sin(e)];
    // The key light is the sun until it is gone, and after that it is the lamps.
    const s = Math.max(e, 0.05);
    M.sun = t < 0.5 ? [WEST[0] * Math.cos(s), WEST[1] * Math.cos(s), Math.sin(s)] : MOODS.night.sun;
  }
  M.rim = t < 0.5 ? 1 : 0;
  M.t = t;
  return M;
}
/** How much of it is night: 0 in daylight, 1 under the lamps. Takes a time or an old-style name. */
export const nightness = (m) => (m === 'night' ? 1 : m === 'dusk' ? 0.5 : typeof m === 'number' ? Math.min(1, Math.max(0, (m - 0.42) / 0.3)) : 0);

/** Which floodlights are lit: they do not all come on at once, and each takes a while to warm up. */
export function lampAt(M, bank) {
  const all = +(M.lampsAll || 0);
  if (M.t === undefined || M.t >= 0.72 || all >= 1 || M.t < 0.5) return M.lamps;
  const on = Math.min(1, Math.max(0, (M.t - 0.505 - ((bank * 7) % 13) * 0.0042) / 0.07));
  // A cough of light, and then it climbs.
  const own = on <= 0 ? 0.05 : 0.22 + 0.78 * on * on;
  return own + (M.lamps - own) * all;
}

const airs = new Map();
/**
 * The light of `mood` in weather `w`: clouds take the sun, rain takes the distance, snow lights it from
 * below. `mood` is a time of day (game/daylight.js) or one of the names in MOODS.
 */
export function moodOf(mood, w) {
  const timed = typeof mood === 'number';
  const M = timed ? lightAt(mood) : MOODS[mood] || MOODS.night;
  if (!w || w.kind === 'clear' || mood === 'studio') return M;
  // It moves all game, so in hundredths: nobody can see a step that size.
  const amt = Math.round(w.amount * 100) / 100;
  const n = nightness(mood);
  if (w.out) {
    // Under glass: the lamps are always on, but the day gets in with them. `through` is what is out there.
    const through = moodOf(mood, w.out);
    const k = 0.42 * (1 - n);
    const day = {};
    for (const q of ['sky', 'crowd', 'fillCol']) day[q] = mixOf(INDOORS[q], through[q], k);
    return { ...INDOORS, ...day, through };
  }
  const key = `${timed ? mood.toFixed(3) : mood}|${w.kind}|${amt}|${w.under ? w.under.kind + w.under.amount.toFixed(2) : ''}`;
  let out = airs.get(key);
  if (out) return out;
  if (w.kind === 'dome') {
    // Daylight comes through the panels.
    const glow = !timed && mood === 'dusk' ? 1.7 : 2.6 - 1.6 * n;
    out = { ...INDOORS, top: INDOORS.top.map((q) => q * glow), mid: INDOORS.mid.map((q) => q * glow), roof: 1 };
  } else if (timed && n > 0 && n < 1) {
    // Somewhere in between, it is some of each.
    const [a, b] = [cloudy(M, w.kind, amt, 0, mood), cloudy(M, w.kind, amt, 1, mood)];
    out = { ...a };
    for (const q in b) if (typeof b[q] === 'number' || (Array.isArray(b[q]) && typeof b[q][0] === 'number')) out[q] = mixOf(a[q], b[q], n);
    out.sun = M.sun; out.lampsAll = true;
  } else out = cloudy(M, w.kind, amt, n, mood);
  if (w.kind === 'fog' && amt < 0.45) {
    // Thin enough, and the day it is hiding comes through. At nothing it IS that day, so it can come and go.
    const under = w.under ? moodOf(mood, w.under) : M;
    const k = amt / 0.45;
    const thin = { ...under };
    for (const q in under) if (q in out && (typeof under[q] === 'number' || (Array.isArray(under[q]) && typeof under[q][0] === 'number'))) thin[q] = mixOf(under[q], out[q], k * k * (3 - 2 * k));
    thin.cover = (under.cover || 0) + ((out.cover || 0) - (under.cover || 0)) * k;
    thin.lampsAll = +(under.lampsAll || 0) + (+(out.lampsAll || 0) - +(under.lampsAll || 0)) * k;
    out = thin;
  }
  if (airs.size > 400) airs.clear();
  airs.set(key, out);
  return out;
}

function cloudy(M, kind, a, lit, mood) {
  const fog = kind === 'fog';
  const falling = kind !== 'clouds' && !fog;
  const grey = (c, k, to) => { const l = (c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15) * to; return [c[0] + (l * 0.97 - c[0]) * k, c[1] + (l - c[1]) * k, c[2] + (l * 1.07 - c[2]) * k]; };
  const snow = kind === 'snow';
  const sun = lit ? (falling ? 0.94 - 0.24 * a : 1) : 1 - (falling ? 0.66 : fog ? 0.5 : 0.36) * (0.4 + 0.6 * a);
  const dim = falling && !snow ? 0.74 - 0.3 * a : 0.86;
  // Scattered cloud lets a sunset through, and is lit up by it. Rain does not.
  const held = kind === 'clouds' ? 0.9 - 0.45 * (1 - a) * (M.dusk || 0) : 0.9;
  // The end of the day gets through as a colour in the gray.
  const late = typeof mood === 'number' && mood > 0 && !lit ? 1 : 0;
  return {
    ...M,
    sunCol: grey(M.sunCol, lit ? 0 : late ? 0.55 : 0.8, 1).map((q) => q * sun),
    fillCol: M.fillCol.map((q) => q * (snow ? 1.2 : 1) * (late ? 1.15 : 1)),
    sky: grey(M.sky, 0.6, 1).map((q) => q * (lit ? 1 : 1.12) * (snow ? 1.15 : 1)),
    crowd: M.crowd.map((q) => q * (lit ? 0.95 : M.crowdSun ? 1.05 : 0.8)),
    crowdSun: M.crowdSun?.map((q) => q * (kind === 'clouds' ? 1 - 0.7 * a : 0.15)),
    top: grey(M.top, held, lit ? 1.6 : dim * 1.25), mid: grey(M.mid, held * (late ? 0.8 : 1), lit ? 1.5 : dim), low: grey(M.low, held * (late ? 0.7 : 0.94), lit ? 1.4 : dim),
    stars: 0, cloud: lit ? 0.12 : late ? M.cloud * 0.6 : 0.55, cover: fog ? 1 : 0.5 + 0.5 * a, lamps: Math.max(M.lamps, falling || fog ? 0.95 : 0.4),
    glowK: (M.glowK || 0) * (kind === 'clouds' ? 1 - 0.6 * a : 0.18), rim: (M.rim || 0) * (kind === 'clouds' ? 1 - a : 0), lampsAll: falling || fog,
    fog: [...(lit ? (fog ? [0.17, 0.19, 0.225] : snow ? [0.12, 0.135, 0.165] : [0.06, 0.07, 0.095]) : fog ? [0.5, 0.535, 0.57] : snow ? [0.52, 0.55, 0.6] : [0.3, 0.34, 0.39]).map((q) => q * (mood === 'dusk' ? 0.62 : late ? 1 - 0.3 * Math.min(1, mood * 2) : 1)), (fog ? 0.0035 + 0.0135 * a : snow ? 0.0014 + 0.0062 * a * a : falling ? 0.0012 + 0.0062 * a * a : M.fog[3] * 1.2)],
  };
}

/**
 * Where the signs are held up: the front half of the lower deck, all the way round, spaced so no
 * two are on top of each other. Each is a board big enough to read, tilted at the field.
 * `cells` is how many different signs there are to hand out; nobody has the same one.
 */
export const SIGN_GRID = { cols: 5, rows: 14 };
export function buildSigns(homeIdx, cells, open = false) {
  const rnd = mulberry32(511 + homeIdx * 17);
  const far = [];
  const near = [];
  const spots = [];
  let n = 0;
  const order = [...Array(cells).keys()];
  for (let i = cells - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const total = ringAt(0).at(-1).s;
  for (let i = 0; i < cells; i++) {
    const row = 1 + Math.floor(rnd() * (open ? 7 : 8));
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

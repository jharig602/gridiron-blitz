/**
 * MESHES, all generated. A player is a set of LOFTS — rings of points swept along a limb — with
 * two-bone skinning at every joint, so a knee bends as a knee rather than as two sausages meeting.
 *
 * Built once at a height of about two yards and shared by everybody; height, weight and head size
 * are bone scales (see skeleton.js), and every stripe, number and logo is painted in the fragment
 * shader from the REST position, so trim is razor sharp at any distance and costs no geometry.
 */

/** Joints in the rest pose: standing square, arms hanging. Parent index, then position. */
export const BONES = [
  ['pelvis', -1, [0, 0, 1.02]],
  ['chest', 0, [0, 0, 1.14]],
  ['head', 1, [0, 0, 1.66]],
  ['uarmL', 1, [-0.31, 0, 1.5]],
  ['farmL', 3, [-0.31, 0, 1.18]],
  ['handL', 4, [-0.31, 0, 0.9]],
  ['uarmR', 1, [0.31, 0, 1.5]],
  ['farmR', 6, [0.31, 0, 1.18]],
  ['handR', 7, [0.31, 0, 0.9]],
  ['thighL', 0, [-0.125, 0, 1.0]],
  ['shinL', 9, [-0.125, 0, 0.54]],
  ['footL', 10, [-0.125, 0, 0.09]],
  ['thighR', 0, [0.125, 0, 1.0]],
  ['shinR', 12, [0.125, 0, 0.54]],
  ['footR', 13, [0.125, 0, 0.09]],
];
export const B = Object.fromEntries(BONES.map(([n], i) => [n, i]));

/** Material slots. The fragment shader switches on these; skeleton/looks fill the palette. */
export const MAT = {
  JERSEY: 0, PANTS: 1, HELMET: 2, SKIN: 3, SOCK: 4, SHOE: 5, GLOVE: 6, MASK: 7,
  BELT: 8, ARM: 9, VISOR: 10, HAIR: 11, TOWEL: 12, FACE: 13, CAP: 14, EYE: 15,
};
export const MATS = 16;

/** pos3, normal3, mat1, bones2, weight1 */
export const STRIDE = 10;

class Builder {
  constructor() {
    this.v = [];
    this.idx = [];
    this.ranges = {};
  }

  vert(p, mat, b0, b1 = b0, w = 0) {
    this.v.push({ p, n: [0, 0, 0], mat, b0, b1, w });
    return this.v.length - 1;
  }

  tri(a, b, c) {
    const A = this.v[a].p;
    const Bp = this.v[b].p;
    const C = this.v[c].p;
    const ux = Bp[0] - A[0], uy = Bp[1] - A[1], uz = Bp[2] - A[2];
    const vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const i of [a, b, c]) {
      this.v[i].n[0] += n[0];
      this.v[i].n[1] += n[1];
      this.v[i].n[2] += n[2];
    }
    this.idx.push(a, b, c);
  }

  /**
   * Sweep rings along `axis`. Each ring: { p, rx, ry, e, mat, b0, b1, w }. `e` squares the ellipse
   * off (2 is round, higher is boxier). A ring's material covers the strip that starts at it.
   */
  loft(rings, { segs = 14, axis = 'z', capA = true, capB = true } = {}) {
    const ringRow = (r, mat) => {
      const row = [];
      const e = 2 / (r.e || 2);
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const u = Math.sign(c) * Math.abs(c) ** e * r.rx;
        const v = Math.sign(s) * Math.abs(s) ** e * r.ry;
        const [x, y, z] = r.p;
        const p = axis === 'z' ? [x + u, y + v, z] : axis === 'y' ? [x + u, y, z + v] : [x, y + u, z + v];
        row.push(this.vert(p, mat, r.b0, r.b1 ?? r.b0, r.w ?? 0));
      }
      return row;
    };
    const rows = rings.map((r) => ringRow(r, r.mat));
    // A colour change gets its own copy of the ring, so a material is constant across a triangle
    // and never has to be interpolated. Normals are welded again in build().
    const ends = rings.map((r, i) => (i && rings[i - 1].mat !== r.mat ? ringRow(r, rings[i - 1].mat) : rows[i]));
    // Winding: make the first quad face away from the ring centre, and use that for the whole loft.
    const probe = () => {
      const a = this.v[rows[0][0]].p, b = this.v[rows[0][1]].p, c = this.v[rows[1][0]].p;
      const n = [
        (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
        (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
        (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
      ];
      const o = rings[0].p;
      return n[0] * (a[0] - o[0]) + n[1] * (a[1] - o[1]) + n[2] * (a[2] - o[2]) > 0;
    };
    const out = probe();
    for (let r = 0; r + 1 < rows.length; r++) {
      for (let i = 0; i < segs; i++) {
        const j = (i + 1) % segs;
        const a = rows[r][i], b = rows[r][j], c = ends[r + 1][i], d = ends[r + 1][j];
        if (out) { this.tri(b, c, a); this.tri(d, c, b); } else { this.tri(c, b, a); this.tri(c, d, b); }
      }
    }
    const cap = (row, ring, flip) => {
      const m = this.vert(ring.p.slice(), ring.mat, ring.b0, ring.b1 ?? ring.b0, ring.w ?? 0);
      for (let i = 0; i < segs; i++) {
        const j = (i + 1) % segs;
        if (flip) this.tri(row[i], row[j], m); else this.tri(row[j], row[i], m);
      }
    };
    if (capA) cap(rows[0], rings[0], !out);
    if (capB) cap(rows[rows.length - 1], { ...rings[rings.length - 1], mat: rings[Math.max(0, rings.length - 2)].mat }, out);
  }

  ellipsoid(c, r, mat, bone, { lat = 12, lon = 18, b1 = bone, w = 0, squash = null } = {}) {
    const rows = [];
    for (let i = 0; i <= lat; i++) {
      const t = (i / lat) * Math.PI;
      const row = [];
      for (let j = 0; j < lon; j++) {
        const a = (j / lon) * Math.PI * 2;
        let d = [Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), Math.cos(t)];
        if (squash) d = squash(d);
        row.push(this.vert([c[0] + d[0] * r[0], c[1] + d[1] * r[1], c[2] + d[2] * r[2]], mat, bone, b1, w));
      }
      rows.push(row);
    }
    for (let i = 0; i < lat; i++) {
      for (let j = 0; j < lon; j++) {
        const k = (j + 1) % lon;
        this.tri(rows[i][j], rows[i + 1][j], rows[i][k]);
        this.tri(rows[i][k], rows[i + 1][j], rows[i + 1][k]);
      }
    }
  }

  /** A round bar along a polyline. */
  tube(pts, r, mat, bone, segs = 6) {
    let prev = null;
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const l = Math.hypot(...t) || 1;
      t = t.map((v) => v / l);
      const up = Math.abs(t[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
      let u = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]];
      const ul = Math.hypot(...u) || 1;
      u = u.map((v) => v / ul);
      const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
      const row = [];
      const rr = Array.isArray(r) ? r[i] : r;
      for (let k = 0; k < segs; k++) {
        const an = (k / segs) * Math.PI * 2;
        const c = Math.cos(an) * rr;
        const sn = Math.sin(an) * rr;
        row.push(this.vert([p[0] + u[0] * c + v[0] * sn, p[1] + u[1] * c + v[1] * sn, p[2] + u[2] * c + v[2] * sn], mat, bone));
      }
      if (prev) {
        for (let k = 0; k < segs; k++) {
          const j = (k + 1) % segs;
          this.tri(prev[k], prev[j], row[k]);
          this.tri(prev[j], row[j], row[k]);
        }
      }
      prev = row;
    });
  }

  /** Name everything added by `fn`, so the renderer can draw it (or not) on its own. */
  part(name, fn) {
    const start = this.idx.length;
    fn();
    this.ranges[name] = { start, count: this.idx.length - start };
  }

  build() {
    const weld = new Map();
    for (const v of this.v) {
      const k = v.p.map((q) => Math.round(q * 1e4)).join();
      const n = weld.get(k);
      if (n) { n[0] += v.n[0]; n[1] += v.n[1]; n[2] += v.n[2]; } else weld.set(k, v.n.slice());
    }
    for (const v of this.v) v.n = weld.get(v.p.map((q) => Math.round(q * 1e4)).join());
    const data = new Float32Array(this.v.length * STRIDE);
    this.v.forEach((v, i) => {
      const l = Math.hypot(...v.n) || 1;
      data.set([...v.p, v.n[0] / l, v.n[1] / l, v.n[2] / l, v.mat, v.b0, v.b1, v.w], i * STRIDE);
    });
    return { data, index: new Uint16Array(this.idx), ranges: this.ranges, verts: this.v.length };
  }
}

const M = MAT;

function legs(b, { pants = M.PANTS, sock = M.SOCK, cut = 0.47, slim = 1 } = {}) {
  for (const s of [-1, 1]) {
    const x = 0.125 * s;
    const th = s < 0 ? B.thighL : B.thighR;
    const sh = s < 0 ? B.shinL : B.shinR;
    const ft = s < 0 ? B.footL : B.footR;
    const k = slim;
    b.loft([
      { p: [x * 0.9, 0, 1.06], rx: 0.115 * k, ry: 0.13 * k, mat: pants, b0: B.pelvis, b1: th, w: 0.25 },
      { p: [x, 0.004, 0.97], rx: 0.122 * k, ry: 0.137 * k, mat: pants, b0: B.pelvis, b1: th, w: 0.7 },
      { p: [x, 0.008, 0.88], rx: 0.119 * k, ry: 0.13 * k, mat: pants, b0: th },
      { p: [x, 0.012, 0.77], rx: 0.107 * k, ry: 0.118 * k, mat: pants, b0: th },
      { p: [x, 0.01, 0.66], rx: 0.092 * k, ry: 0.103 * k, mat: pants, b0: th },
      { p: [x, 0.012, 0.6], rx: 0.084 * k, ry: 0.096 * k, mat: pants, b0: th, b1: sh, w: 0.18 },
      { p: [x, 0.02, 0.545], rx: 0.081 * k, ry: 0.096 * k, mat: pants, b0: th, b1: sh, w: 0.5 },
      { p: [x, 0.012, 0.5], rx: 0.076 * k, ry: 0.086 * k, mat: pants, b0: th, b1: sh, w: 0.85 },
      { p: [x, 0.002, cut], rx: 0.074 * k, ry: 0.082 * k, mat: sock, b0: sh },
      { p: [x, -0.008, 0.4], rx: 0.074 * k, ry: 0.083 * k, mat: sock, b0: sh },
      { p: [x, -0.018, 0.32], rx: 0.073 * k, ry: 0.084 * k, mat: sock, b0: sh },
      { p: [x, -0.013, 0.22], rx: 0.056 * k, ry: 0.066 * k, mat: sock, b0: sh },
      { p: [x, -0.005, 0.14], rx: 0.043 * k, ry: 0.052 * k, mat: sock, b0: sh },
      { p: [x, -0.004, 0.12], rx: 0.05, ry: 0.06, mat: M.SHOE, b0: sh, b1: ft, w: 0.5 },
      { p: [x, 0, 0.06], rx: 0.05, ry: 0.066, mat: M.SHOE, b0: ft },
    ], { segs: 14, capA: false });
    b.loft([
      { p: [x, -0.095, 0.05], rx: 0.03, ry: 0.032, mat: M.SHOE, b0: ft },
      { p: [x, -0.08, 0.052], rx: 0.045, ry: 0.05, mat: M.SHOE, b0: ft },
      { p: [x, 0, 0.055], rx: 0.05, ry: 0.055, mat: M.SHOE, b0: ft },
      { p: [x, 0.09, 0.043], rx: 0.055, ry: 0.043, mat: M.SHOE, b0: ft },
      { p: [x, 0.17, 0.035], rx: 0.052, ry: 0.034, mat: M.SHOE, b0: ft },
      { p: [x, 0.215, 0.03], rx: 0.03, ry: 0.024, mat: M.SHOE, b0: ft },
    ], { segs: 12, axis: 'y' });
  }
}

function arms(b) {
  const sleeve = 1.335;
  const cuffMat = M.ARM;
  for (const s of [-1, 1]) {
    const x = 0.31 * s;
    const u = s < 0 ? B.uarmL : B.uarmR;
    const f = s < 0 ? B.farmL : B.farmR;
    const h = s < 0 ? B.handL : B.handR;
    b.loft([
      { p: [x * 0.96, 0, 1.545], rx: 0.07, ry: 0.08, mat: M.JERSEY, b0: B.chest, b1: u, w: 0.6 },
      { p: [x, 0, 1.47], rx: 0.111, ry: 0.112, mat: M.JERSEY, b0: u },
      { p: [x, 0, 1.39], rx: 0.105, ry: 0.101, mat: M.JERSEY, b0: u },
      { p: [x, 0, sleeve], rx: 0.097, ry: 0.098, mat: M.JERSEY, b0: u },
      { p: [x, 0, sleeve], rx: 0.082, ry: 0.086, mat: cuffMat, b0: u },
      { p: [x, 0.004, 1.27], rx: 0.082, ry: 0.088, mat: cuffMat, b0: u },
      { p: [x, 0, 1.215], rx: 0.058, ry: 0.063, mat: cuffMat, b0: u, b1: f, w: 0.25 },
      { p: [x, -0.004, 1.18], rx: 0.055, ry: 0.059, mat: cuffMat, b0: u, b1: f, w: 0.55 },
      { p: [x, 0, 1.14], rx: 0.058, ry: 0.059, mat: cuffMat, b0: u, b1: f, w: 0.9 },
      { p: [x, 0, 1.07], rx: 0.066, ry: 0.064, mat: cuffMat, b0: f },
      { p: [x, 0, 0.97], rx: 0.043, ry: 0.043, mat: cuffMat, b0: f },
      { p: [x, 0, 0.935], rx: 0.039, ry: 0.039, mat: M.GLOVE, b0: f },
      { p: [x, 0, 0.9], rx: 0.036, ry: 0.043, mat: M.GLOVE, b0: f, b1: h, w: 0.6 },
      { p: [x, 0.005, 0.85], rx: 0.034, ry: 0.056, mat: M.GLOVE, b0: h, e: 2.6 },
      { p: [x, 0.008, 0.79], rx: 0.03, ry: 0.055, mat: M.GLOVE, b0: h, e: 2.8 },
      { p: [x, 0.01, 0.78], rx: 0.023, ry: 0.05, mat: M.GLOVE, b0: h, e: 2.8 },
    ], { segs: 12, capA: false });
    // Four curled, padded fingers tucked under the palm.
    for (let i = 0; i < 4; i++) {
      const y = 0.048 - i * 0.026;
      const tip = 0.729 + (i === 3 ? 0.014 : 0);
      b.tube([[x, y, 0.798], [x - 0.003 * s, y, 0.759], [x - 0.024 * s, y, tip],
        [x - 0.044 * s, y, tip + 0.012]], [0.016, 0.014, 0.013, 0.01], M.GLOVE, h, 6);
    }
    b.tube([[x - 0.012 * s, 0.045, 0.865], [x - 0.02 * s, 0.075, 0.83], [x - 0.02 * s, 0.082, 0.795]], [0.018, 0.016, 0.009], M.GLOVE, h, 6);
  }
}

/**
 * Arms in long sleeves, for anybody not playing. The cloth has to turn the elbow with the arm inside it, so it
 * goes from the upper arm to the forearm a ring at a time, and stops at a shirt cuff. Real fingers: at the
 * halftime desk the hands are half the picture.
 */
function sleeves(b) {
  for (const s of [-1, 1]) {
    const x = 0.31 * s;
    const u = s < 0 ? B.uarmL : B.uarmR;
    const f = s < 0 ? B.farmL : B.farmR;
    const h = s < 0 ? B.handL : B.handR;
    const ring = (z, r, w, y = 0) => ({ p: [x, y, z], rx: r * 0.95, ry: r, mat: M.JERSEY, b0: u, b1: f, w });
    b.loft([
      { p: [x * 0.96, 0, 1.545], rx: 0.054, ry: 0.062, mat: M.JERSEY, b0: B.chest, b1: u, w: 0.6 },
      ring(1.47, 0.071, 0), ring(1.39, 0.069, 0), ring(1.31, 0.064, 0), ring(1.26, 0.061, 0.06),
      ring(1.225, 0.06, 0.2), ring(1.2, 0.06, 0.36, -0.002), ring(1.18, 0.061, 0.5, -0.004), ring(1.16, 0.06, 0.64, -0.002),
      ring(1.135, 0.059, 0.8), ring(1.1, 0.058, 0.94), ring(1.05, 0.055, 1), ring(1.0, 0.051, 1), ring(0.957, 0.048, 1),
      ring(0.954, 0.039, 1), ring(0.932, 0.038, 1),
      { p: [x, 0, 0.931], rx: 0.029, ry: 0.034, mat: M.GLOVE, b0: f },
      { p: [x, 0, 0.9], rx: 0.026, ry: 0.036, mat: M.GLOVE, b0: f, b1: h, w: 0.6 },
      { p: [x, 0.002, 0.87], rx: 0.026, ry: 0.044, mat: M.GLOVE, b0: h, e: 2.5 },
      { p: [x, 0.003, 0.835], rx: 0.024, ry: 0.049, mat: M.GLOVE, b0: h, e: 2.8 },
      { p: [x, 0.002, 0.808], rx: 0.018, ry: 0.047, mat: M.GLOVE, b0: h, e: 2.8 },
    ], { segs: 14, capA: false });
    // Index finger to little finger, a touch curled toward the palm.
    [[0.036, 0.074], [0.0125, 0.084], [-0.011, 0.077], [-0.033, 0.06]].forEach(([y, l]) => {
      const at = (k, in_) => [x - in_ * s, 0.002 + y * (1 + 0.12 * k), 0.815 - l * k];
      b.tube([at(0, 0), at(0.4, 0.002), at(0.72, 0.009), at(1, 0.02)], [0.0125, 0.0122, 0.0112, 0.0085], M.GLOVE, h, 7);
    });
    b.tube([[x - 0.006 * s, 0.03, 0.88], [x - 0.016 * s, 0.058, 0.85], [x - 0.02 * s, 0.068, 0.822], [x - 0.022 * s, 0.07, 0.797]], [0.016, 0.0155, 0.0135, 0.009], M.GLOVE, h, 7);
  }
}

/** A football player. Parts: body, shell, hardware, mask_open / robot / cage / single, visor, hair, towel. */
export function buildPlayer() {
  const b = new Builder();
  b.part('body', () => {
    legs(b, { slim: 1.07 });
    arms(b);
    // Trunk: hips, belt, then the jersey widening into the pads.
    const P = B.pelvis;
    const C = B.chest;
    b.loft([
      { p: [0, 0, 0.9], rx: 0.1, ry: 0.1, mat: M.PANTS, b0: P },
      { p: [0, -0.005, 0.95], rx: 0.185, ry: 0.15, mat: M.PANTS, b0: P },
      { p: [0, -0.01, 1.02], rx: 0.2, ry: 0.162, mat: M.PANTS, b0: P },
      { p: [0, -0.003, 1.09], rx: 0.187, ry: 0.15, mat: M.BELT, b0: P },
      { p: [0, 0, 1.115], rx: 0.188, ry: 0.15, mat: M.JERSEY, b0: P, b1: C, w: 0.25 },
      { p: [0, 0.004, 1.17], rx: 0.196, ry: 0.156, mat: M.JERSEY, b0: P, b1: C, w: 0.55 },
      { p: [0, 0.006, 1.25], rx: 0.212, ry: 0.166, mat: M.JERSEY, b0: P, b1: C, w: 0.88 },
      { p: [0, 0.006, 1.34], rx: 0.238, ry: 0.18, mat: M.JERSEY, b0: C, e: 2.3 },
      { p: [0, 0.004, 1.43], rx: 0.262, ry: 0.19, mat: M.JERSEY, b0: C, e: 2.5 },
      { p: [0, 0, 1.52], rx: 0.255, ry: 0.18, mat: M.JERSEY, b0: C, e: 2.4 },
      { p: [0, 0, 1.6], rx: 0.17, ry: 0.145, mat: M.JERSEY, b0: C },
      { p: [0, 0.005, 1.645], rx: 0.1, ry: 0.105, mat: M.SKIN, b0: C },
      { p: [0, 0.012, 1.7], rx: 0.078, ry: 0.085, mat: M.SKIN, b0: C, b1: B.head, w: 0.5 },
      { p: [0, 0.018, 1.78], rx: 0.076, ry: 0.084, mat: M.SKIN, b0: B.head },
    ], { segs: 22 });
    // The pads: one yoke across the shoulders, the widest thing about him.
    const yoke = [[-0.438, 0.04, 0.032, 1.472], [-0.423, 0.101, 0.083, 1.485], [-0.38, 0.15, 0.121, 1.505], [-0.31, 0.173, 0.127, 1.52],
      [-0.2, 0.172, 0.108, 1.54], [-0.1, 0.17, 0.092, 1.555]];
    const full = [...yoke, [0, 0.165, 0.078, 1.56], ...yoke.slice().reverse().map(([x, ...r]) => [-x, ...r])];
    b.loft(full.map(([x, ry, rz, z]) => ({
      p: [x, 0, z], rx: ry, ry: rz, mat: M.JERSEY, b0: C,
      b1: x < 0 ? B.uarmL : B.uarmR, w: Math.max(0, Math.min(0.42, (Math.abs(x) - 0.22) * 2.6)),
    })), { segs: 16, axis: 'x' });
    // Inside the helmet: a head, so there is a face behind the bars.
    b.ellipsoid([0, 0.028, 1.83], [0.112, 0.13, 0.15], M.FACE, B.head, { lat: 12, lon: 16 });
    b.ellipsoid([0, 0.155, 1.815], [0.017, 0.025, 0.024], M.FACE, B.head, { lat: 5, lon: 6 });
  });
  b.part('shell', () => {
    b.ellipsoid([0, 0, 1.85], [0.168, 0.2, 0.178], M.HELMET, B.head, {
      lat: 22, lon: 34,
      // Pull the jaw flaps down and in: a helmet is not an egg.
      squash: (d) => (d[2] < 0 ? [d[0] * (1 - 0.1 * d[2] * d[2]), d[1] * (d[1] > 0 ? 0.94 : 0.97), d[2] * 0.98] : d),
    });
  });
  const arc = (z, spread, rx = 0.172, ry = 0.262, drop = 0) => {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const a = -spread + (i / 12) * spread * 2;
      pts.push([Math.sin(a) * rx, Math.cos(a) * ry - 0.01, z - drop * Math.cos(a)]);
    }
    return pts;
  };
  const up = (x, z0, z1) => {
    const y = Math.sqrt(Math.max(0, 1 - (x / 0.172) ** 2)) * 0.262 - 0.01;
    return [[x, y, z0], [x, y + 0.006, (z0 + z1) / 2], [x, y - 0.012, z1]];
  };
  // Shared hardware follows the head through every pose and every cage option.
  b.part('hardware', () => {
    b.tube(arc(1.923, 0.86, 0.168, 0.2, 0.006), 0.012, M.MASK, B.head, 6);
    b.ellipsoid([0, 0.141, 1.716], [0.066, 0.043, 0.036], M.TOWEL, B.head, { lat: 5, lon: 10 });
    for (const side of [-1, 1]) {
      const hinge = [side * 0.153, 0.09, 1.821];
      b.ellipsoid(hinge, [0.012, 0.022, 0.022], M.MASK, B.head, { lat: 5, lon: 8 });
      b.tube([hinge, [side * 0.146, 0.119, 1.866], [side * 0.124, 0.129, 1.92]], 0.009, M.MASK, B.head, 6);
      b.tube([hinge, [side * 0.121, 0.126, 1.758], [side * 0.05, 0.151, 1.714]], 0.011, M.TOWEL, B.head, 6);
    }
  });
  const R = 0.0105;
  b.part('mask_open', () => {
    b.tube(arc(1.8, 1.25), R, M.MASK, B.head);
    b.tube(arc(1.755, 1.2, 0.17, 0.262, 0.012), R, M.MASK, B.head);
    for (const x of [-0.07, 0.07]) b.tube(up(x, 1.8, 1.75), R, M.MASK, B.head);
  });
  b.part('mask_robot', () => {
    b.tube(arc(1.808, 1.25), R, M.MASK, B.head);
    b.tube(arc(1.765, 1.25), R, M.MASK, B.head);
    b.tube(arc(1.72, 1.1, 0.16, 0.25, 0.01), R, M.MASK, B.head);
    b.tube(up(0, 1.808, 1.71), R, M.MASK, B.head);
    for (const x of [-0.085, 0.085]) b.tube(up(x, 1.808, 1.72), R, M.MASK, B.head);
  });
  b.part('mask_cage', () => {
    b.tube(arc(1.82, 1.3), R, M.MASK, B.head);
    b.tube(arc(1.775, 1.28), R, M.MASK, B.head);
    b.tube(arc(1.73, 1.2, 0.165, 0.255, 0.008), R, M.MASK, B.head);
    b.tube(arc(1.7, 0.95, 0.15, 0.235, 0.01), R, M.MASK, B.head);
    b.tube(up(0, 1.9, 1.69), R, M.MASK, B.head);
    for (const x of [-0.06, 0.06, -0.115, 0.115]) b.tube(up(x, 1.82, 1.71), R, M.MASK, B.head);
  });
  b.part('mask_single', () => b.tube(arc(1.775, 1.3), 0.012, M.MASK, B.head));
  b.part('visor', () => {
    const rows = [];
    for (let i = 0; i <= 4; i++) {
      const row = [];
      for (let j = 0; j <= 14; j++) {
        const a = -1.02 + (j / 14) * 2.04;
        const z = 1.815 + (i / 4) * 0.095;
        row.push(b.vert([Math.sin(a) * 0.157, Math.cos(a) * 0.206 + 0.004, z], M.VISOR, B.head));
      }
      rows.push(row);
    }
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 14; j++) {
        b.tri(rows[i][j], rows[i + 1][j], rows[i][j + 1]);
        b.tri(rows[i][j + 1], rows[i + 1][j], rows[i + 1][j + 1]);
      }
    }
  });
  b.part('hair', () => {
    for (let i = 0; i < 9; i++) {
      const x = -0.1 + (i / 8) * 0.2;
      const l = 0.17 + 0.05 * Math.sin(i * 2.4);
      const y = -0.13 - 0.03 * (1 - (x / 0.1) ** 2);
      b.tube([[x, y + 0.03, 1.75], [x * 1.1, y - 0.03, 1.69], [x * 1.2, y - 0.055, 1.69 - l * 0.5], [x * 1.25, y - 0.05, 1.69 - l]],
        [0.018, 0.019, 0.016, 0.007], M.HAIR, B.head, 6);
    }
  });
  b.part('towel', () => b.loft([
    { p: [0.09, 0.168, 1.09], rx: 0.035, ry: 0.008, mat: M.TOWEL, b0: B.pelvis },
    { p: [0.092, 0.178, 1.0], rx: 0.042, ry: 0.008, mat: M.TOWEL, b0: B.pelvis },
    { p: [0.095, 0.175, 0.88], rx: 0.045, ry: 0.007, mat: M.TOWEL, b0: B.pelvis },
  ], { segs: 8 }));
  return b.build();
}

/**
 * Somebody who is not playing: officials, coaches, the men at the halftime desk. The same skeleton
 * and the same animation, in ordinary clothes and with an actual face.
 */
export function buildCivilian() {
  const b = new Builder();
  b.part('body', () => {
    legs(b, { sock: M.PANTS, cut: 0.47, slim: 0.92 });
    sleeves(b);
    const P = B.pelvis;
    const C = B.chest;
    b.loft([
      { p: [0, 0, 0.9], rx: 0.1, ry: 0.1, mat: M.PANTS, b0: P },
      { p: [0, 0, 0.95], rx: 0.178, ry: 0.142, mat: M.PANTS, b0: P },
      { p: [0, 0, 1.03], rx: 0.185, ry: 0.15, mat: M.JERSEY, b0: P },
      { p: [0, 0.004, 1.12], rx: 0.18, ry: 0.148, mat: M.JERSEY, b0: P, b1: C, w: 0.35 },
      { p: [0, 0.006, 1.22], rx: 0.192, ry: 0.153, mat: M.JERSEY, b0: P, b1: C, w: 0.8 },
      { p: [0, 0.006, 1.34], rx: 0.222, ry: 0.16, mat: M.JERSEY, b0: C, e: 2.3 },
      { p: [0, 0, 1.45], rx: 0.255, ry: 0.155, mat: M.JERSEY, b0: C, e: 2.5 },
      { p: [0, -0.004, 1.52], rx: 0.262, ry: 0.13, mat: M.JERSEY, b0: C, e: 2.3 },
      { p: [0, -0.006, 1.575], rx: 0.18, ry: 0.105, mat: M.JERSEY, b0: C },
      { p: [0, -0.002, 1.62], rx: 0.082, ry: 0.085, mat: M.SKIN, b0: C },
      { p: [0, 0.008, 1.68], rx: 0.066, ry: 0.073, mat: M.SKIN, b0: C, b1: B.head, w: 0.5 },
      { p: [0, 0.014, 1.76], rx: 0.066, ry: 0.073, mat: M.SKIN, b0: B.head },
    ], { segs: 22 });
    for (const s of [-1, 1]) b.ellipsoid([0.262 * s, 0, 1.495], [0.082, 0.088, 0.07], M.JERSEY, C, { lat: 8, lon: 12, b1: s < 0 ? B.uarmL : B.uarmR, w: 0.45 });
    // The head: skull, a jaw, ears, a nose. Eyes, brows and mouth are painted by the shader.
    b.ellipsoid([0, 0.02, 1.84], [0.108, 0.13, 0.15], M.FACE, B.head, {
      lat: 20, lon: 26,
      squash: (d) => {
        const down = Math.max(0, -d[2]);
        return [d[0] * (1 - 0.2 * down * down), d[1] * (d[1] > 0 ? 1 - 0.05 * down : 0.98) + 0.06 * down * Math.max(0, d[1]), d[2]];
      },
    });
    b.loft([
      { p: [0, 0.142, 1.862], rx: 0.011, ry: 0.012, mat: M.FACE, b0: B.head },
      { p: [0, 0.157, 1.832], rx: 0.015, ry: 0.018, mat: M.FACE, b0: B.head },
      { p: [0, 0.163, 1.812], rx: 0.021, ry: 0.02, mat: M.FACE, b0: B.head },
      { p: [0, 0.152, 1.8], rx: 0.013, ry: 0.012, mat: M.FACE, b0: B.head },
    ], { segs: 10 });
    for (const s of [-1, 1]) b.ellipsoid([0.109 * s, 0.01, 1.832], [0.014, 0.028, 0.037], M.FACE, B.head, { lat: 8, lon: 8 });
  });
  b.part('hair_short', () => b.ellipsoid([0, 0.004, 1.866], [0.118, 0.14, 0.142], M.HAIR, B.head, {
    lat: 18, lon: 26,
    // Cut a hairline into it: anything in front and low is pulled inside the skull.
    squash: (d) => {
      const front = d[1] > 0.32 && d[2] < 0.62 - 0.12 * Math.abs(d[0]);
      const low = d[2] < -0.38;
      return front || low ? [d[0] * 0.8, d[1] * 0.8, d[2] * 0.8] : d;
    },
  }));
  b.part('cap', () => {
    b.ellipsoid([0, 0.01, 1.9], [0.122, 0.146, 0.115], M.CAP, B.head, { lat: 14, lon: 24, squash: (d) => (d[2] < -0.02 ? [d[0], d[1], -0.02] : d) });
    b.loft([
      { p: [0, 0.1, 1.9], rx: 0.1, ry: 0.008, mat: M.CAP, b0: B.head },
      { p: [0, 0.17, 1.895], rx: 0.095, ry: 0.007, mat: M.CAP, b0: B.head },
      { p: [0, 0.225, 1.885], rx: 0.07, ry: 0.006, mat: M.CAP, b0: B.head },
      { p: [0, 0.245, 1.88], rx: 0.03, ry: 0.004, mat: M.CAP, b0: B.head },
    ], { segs: 12, axis: 'y' });
  });
  b.part('headset', () => {
    const pts = [];
    for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; pts.push([Math.cos(a) * 0.128, 0.005, 1.84 + Math.sin(a) * 0.178]); }
    b.tube(pts, 0.009, M.EYE, B.head);
    for (const s of [-1, 1]) b.ellipsoid([0.124 * s, 0.005, 1.835], [0.022, 0.042, 0.048], M.EYE, B.head, { lat: 8, lon: 10 });
    b.tube([[-0.125, 0.02, 1.82], [-0.11, 0.12, 1.775], [-0.045, 0.175, 1.765]], 0.006, M.EYE, B.head);
    b.ellipsoid([-0.04, 0.178, 1.765], [0.014, 0.014, 0.014], M.EYE, B.head, { lat: 5, lon: 6 });
  });
  // Down past the collar, behind the ears.
  b.part('hair_long', () => {
    b.loft([
      { p: [0, -0.03, 1.93], rx: 0.112, ry: 0.112, mat: M.HAIR, b0: B.head },
      { p: [0, -0.045, 1.84], rx: 0.132, ry: 0.108, mat: M.HAIR, b0: B.head },
      { p: [0, -0.058, 1.74], rx: 0.138, ry: 0.09, mat: M.HAIR, b0: B.head },
      { p: [0, -0.07, 1.64], rx: 0.13, ry: 0.07, mat: M.HAIR, b0: B.head },
      { p: [0, -0.075, 1.57], rx: 0.1, ry: 0.045, mat: M.HAIR, b0: B.head },
    ], { segs: 20 });
  });
  // Swept back off the forehead, with some height to it.
  b.part('hair_swept', () => b.ellipsoid([0, -0.012, 1.93], [0.112, 0.138, 0.1], M.HAIR, B.head, { lat: 14, lon: 22, squash: (d) => (d[2] < -0.1 ? [d[0] * 0.9, d[1] * 0.9, -0.1] : d) }));
  b.part('beard', () => b.ellipsoid([0, 0.03, 1.755], [0.09, 0.118, 0.066], M.HAIR, B.head, {
    lat: 14, lon: 22,
    // Along the jaw only: open round the mouth, and nothing behind the ears.
    squash: (d) => (d[2] > 0.45 || d[1] < -0.2 ? [d[0] * 0.7, d[1] * 0.7, d[2] * 0.7] : d),
  }));
  b.part('glasses', () => {
    for (const s of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI * 2; pts.push([s * 0.043 + Math.cos(a) * 0.031, 0.153 - Math.abs(s * 0.043 + Math.cos(a) * 0.031) * 0.28, 1.852 + Math.sin(a) * 0.024]); }
      b.tube(pts, 0.0042, M.EYE, B.head);
      b.tube([[s * 0.074, 0.13, 1.856], [s * 0.104, 0.07, 1.856], [s * 0.112, 0.0, 1.85]], 0.0036, M.EYE, B.head);
    }
    b.tube([[-0.013, 0.15, 1.858], [0, 0.153, 1.861], [0.013, 0.15, 1.858]], 0.0038, M.EYE, B.head);
  });
  b.part('moustache', () => b.loft([
    { p: [-0.052, 0.128, 1.772], rx: 0.008, ry: 0.006, mat: M.HAIR, b0: B.head },
    { p: [-0.03, 0.148, 1.785], rx: 0.014, ry: 0.012, mat: M.HAIR, b0: B.head },
    { p: [0, 0.158, 1.79], rx: 0.013, ry: 0.012, mat: M.HAIR, b0: B.head },
    { p: [0.03, 0.148, 1.785], rx: 0.014, ry: 0.012, mat: M.HAIR, b0: B.head },
    { p: [0.052, 0.128, 1.772], rx: 0.008, ry: 0.006, mat: M.HAIR, b0: B.head },
  ], { segs: 8, axis: 'x' }));
  return b.build();
}

// --- unskinned things -----------------------------------------------------------------------------

/** A plain mesh for props: pos3, normal3, colour3. */
export class PropBuilder {
  constructor() { this.v = []; }

  quad(a, b, c, d, col) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const l = Math.hypot(...n) || 1;
    n = n.map((k) => k / l);
    for (const p of [a, b, c, a, c, d]) this.v.push(...p, ...n, ...col);
  }

  box([x0, y0, z0], [x1, y1, z1], col) {
    const p = (i) => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0];
    this.quad(p(0), p(1), p(5), p(4), col);
    this.quad(p(3), p(2), p(6), p(7), col);
    this.quad(p(2), p(0), p(4), p(6), col);
    this.quad(p(1), p(3), p(7), p(5), col);
    this.quad(p(4), p(5), p(7), p(6), col);
    this.quad(p(2), p(3), p(1), p(0), col);
  }

  tube(pts, r, col, segs = 10) {
    let prev = null;
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const l = Math.hypot(...t) || 1;
      t = t.map((k) => k / l);
      const up = Math.abs(t[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
      let u = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]];
      const ul = Math.hypot(...u) || 1;
      u = u.map((k) => k / ul);
      const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
      const row = [];
      for (let k = 0; k <= segs; k++) {
        const an = (k / segs) * Math.PI * 2;
        const n = [0, 1, 2].map((q) => u[q] * Math.cos(an) + v[q] * Math.sin(an));
        row.push({ p: [0, 1, 2].map((q) => p[q] + n[q] * r), n });
      }
      if (prev) {
        for (let k = 0; k < segs; k++) {
          for (const q of [prev[k], prev[k + 1], row[k], prev[k + 1], row[k + 1], row[k]]) this.v.push(...q.p, ...q.n, ...col);
        }
      }
      prev = row;
    });
  }

  build() { return new Float32Array(this.v); }
}

/** A football: prolate, with real points. Rest pose along y, laces up. */
export function buildBall() {
  const b = new Builder();
  const rings = [];
  for (let i = 0; i <= 18; i++) {
    const t = -1 + (i / 18) * 2;
    const r = 0.5 * Math.pow(Math.max(0, 1 - Math.abs(t) ** 1.9), 0.78) * 0.62;
    rings.push({ p: [0, t * 0.5, 0], rx: Math.max(0.004, r), ry: Math.max(0.004, r), mat: 0, b0: 0 });
  }
  b.part('ball', () => b.loft(rings, { segs: 20, axis: 'y' }));
  return b.build();
}

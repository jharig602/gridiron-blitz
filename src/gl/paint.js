import { emblem, haveBadges } from '../ui/art.js';
import { FIELD } from '../tuning.js';
import { TEAMS } from '../data/teams.js';
import { GHOSTS } from '../data/ghosts.js';
import { mulberry32 } from '../core/rng.js';

/**
 * Everything flat that gets painted once into a canvas and handed to the GPU: the team marks,
 * jersey digits, the field's paint, the LED boards and the scoreboard. All drawn here, from
 * nothing — every mark is invented for this game.
 */

const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

// =================================================================================================
// THE MARKS. Each draws into a -1..1 box (y down) with a main colour and a second colour.
// =================================================================================================

const TAU = Math.PI * 2;
const poly = (c, col, pts) => {
  c.fillStyle = col;
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) (i ? c.lineTo(pts[i], pts[i + 1]) : c.moveTo(pts[i], pts[i + 1]));
  c.closePath();
  c.fill();
};
const disc = (c, col, x, y, r, r2 = r) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, r, r2, 0, 0, TAU); c.fill(); };
const ring = (c, col, x, y, r, w, a0 = 0, a1 = TAU) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, a0, a1); c.stroke(); };
const line = (c, col, w, pts, cap = 'butt') => {
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = cap; c.lineJoin = 'round';
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) (i ? c.lineTo(pts[i], pts[i + 1]) : c.moveTo(pts[i], pts[i + 1]));
  c.stroke();
};
const blob = (c, col, d) => { c.fillStyle = col; c.fill(new Path2D(d)); };
const turned = (c, a, fn) => { c.save(); c.rotate(a); fn(); c.restore(); };
const flip = (c, fn) => { fn(); c.save(); c.scale(-1, 1); fn(); c.restore(); };
const burst = (c, col, n, r0, r1, a0 = 0) => {
  const pts = [];
  for (let i = 0; i < n * 2; i++) { const a = a0 + (i / (n * 2)) * TAU; const r = i % 2 ? r0 : r1; pts.push(Math.sin(a) * r, -Math.cos(a) * r); }
  poly(c, col, pts);
};
const gear = (c, col, n, r) => { for (let i = 0; i < n; i++) turned(c, (i / n) * TAU, () => poly(c, col, [-0.16, -r, 0.16, -r, 0.21, -r + 0.3, -0.21, -r + 0.3])); disc(c, col, 0, 0, r - 0.17); };
const sword = (c, a, b) => { poly(c, a, [-0.09, 0.35, 0.09, 0.35, 0.09, -0.75, 0, -1, -0.09, -0.75]); poly(c, b, [-0.32, 0.33, 0.32, 0.33, 0.32, 0.47, -0.32, 0.47]); poly(c, a, [-0.07, 0.47, 0.07, 0.47, 0.07, 0.8, -0.07, 0.8]); disc(c, b, 0, 0.84, 0.12); };

const MARKS = {
  // A lowered head and a sweep of horn.
  BUF: (c, a, b) => { flip(c, () => blob(c, b, 'M.3 -.32 C.75 -.3 .95 -.6 .86 -.95 C1.1 -.55 .95 -.02 .34 .02Z')); poly(c, a, [-0.4, -0.38, 0.4, -0.38, 0.46, 0, 0.24, 0.5, 0.2, 0.85, -0.2, 0.85, -0.24, 0.5, -0.46, 0]); poly(c, b, [-0.3, 0.02, -0.08, 0.14, -0.26, 0.18]); poly(c, b, [0.3, 0.02, 0.08, 0.14, 0.26, 0.18]); },
  MIA: (c, a, b) => { blob(c, a, 'M-1 .55 C-.9 -.5 -.1 -1 .62 -.62 C.15 -.62 -.02 -.2 .22 .06 C.45 .3 .8 .28 1 .1 C.95 .55 .6 .8 0 .8 L-1 .8Z'); blob(c, b, 'M-.72 .55 C-.6 -.12 -.32 -.5 .02 -.55 C-.3 -.1 -.2 .45 .35 .55Z'); },
  NE: (c, a, b) => { for (const s of [-1, 1]) turned(c, s * 0.8, () => { poly(c, a, [-0.06, -0.98, 0.06, -0.98, 0.07, 0.35, -0.07, 0.35]); poly(c, b, [-0.09, 0.3, 0.09, 0.3, 0.22, 0.95, -0.1, 0.95]); }); disc(c, a, 0, 0, 0.2); disc(c, b, 0, 0, 0.1); },
  NYS: (c, a, b) => { blob(c, a, 'M0 -.92 L.78 -.62 C.8 .2 .5 .72 0 1 C-.5 .72 -.8 .2 -.78 -.62Z'); blob(c, b, 'M0 -.66 L.52 -.45 C.54 .12 .32 .46 0 .68Z'); poly(c, a, [-0.05, -0.7, 0.05, -0.7, 0.05, 0.7, -0.05, 0.7]); },
  BAL: (c, a, b) => { blob(c, a, 'M-1 -.42 L.9 -.42 L.9 -.12 C.5 -.1 .3 .06 .28 .3 L.55 .62 L.55 .82 L-.5 .82 L-.5 .62 L-.22 .3 C-.25 .08 -.6 .05 -1 -.42Z'); poly(c, b, [-0.4, -0.86, 0.35, -0.86, 0.35, -0.6, -0.4, -0.6]); },
  CIN: (c, a, b) => { for (let i = 0; i < 4; i++) blob(c, i % 2 ? b : a, `M${-0.82 + i * 0.42} ${0.72 - (i % 3) * 0.08} C${-0.62 + i * 0.42} .1 ${-0.42 + i * 0.42} -.45 ${-0.12 + i * 0.4} -.95 C${-0.12 + i * 0.4} -.3 ${-0.32 + i * 0.42} .35 ${-0.82 + i * 0.42} ${0.72 - (i % 3) * 0.08}Z`); },
  CLE: (c, a, b) => { poly(c, a, [-0.75, -0.3, 0.75, -0.3, 0.5, 0.75, -0.5, 0.75]); blob(c, b, 'M-.5 -.36 C-.5 -.75 -.18 -.66 -.16 -1 C.12 -.82 .08 -.62 .2 -.6 C.28 -.7 .28 -.78 .26 -.86 C.55 -.7 .56 -.5 .5 -.36Z'); poly(c, b, [-0.42, 0.05, 0.42, 0.05, 0.36, 0.28, -0.36, 0.28]); },
  PIT: (c, a, b) => { turned(c, 0.7, () => { poly(c, b, [-0.08, -0.4, 0.08, -0.4, 0.1, 1, -0.1, 1]); poly(c, a, [-0.6, -0.92, 0.42, -0.92, 0.62, -0.62, 0.42, -0.36, -0.6, -0.36]); }); disc(c, b, -0.7, 0.3, 0.09); disc(c, a, -0.5, 0.66, 0.07); },
  HOU: (c, a, b) => { line(c, a, 0.13, [-0.6, 0.9, -0.12, -0.7, 0.12, -0.7, 0.6, 0.9]); line(c, a, 0.09, [-0.48, 0.45, 0.3, -0.05, -0.2, -0.38]); line(c, a, 0.09, [0.48, 0.45, -0.3, -0.05, 0.2, -0.38]); blob(c, b, 'M0 -1.02 C.3 -.75 .22 -.5 0 -.5 C-.22 -.5 -.3 -.75 0 -1.02Z'); },
  IND: (c, a, b) => { for (let i = 0; i < 3; i++) { const x = -0.75 + i * 0.5; poly(c, i === 2 ? b : a, [x - 0.15, -0.72, x + 0.15, -0.72, x + 0.6, 0, x + 0.15, 0.72, x - 0.15, 0.72, x + 0.28, 0]); } },
  JAX: (c, a, b) => { for (const s of [-1, 1]) turned(c, s * 0.72, () => sword(c, a, b)); },
  TEN: (c, a, b) => { blob(c, a, 'M-1 .32 C-.6 .62 .6 .62 1 .32 C.75 .18 .55 .2 .46 .2 L.34 -.5 C.2 -.72 .1 -.5 0 -.5 C-.1 -.5 -.2 -.72 -.34 -.5 L-.46 .2 C-.55 .2 -.75 .18 -1 .32Z'); poly(c, b, [-0.45, 0.06, 0.45, 0.06, 0.47, 0.24, -0.47, 0.24]); },
  DEN: (c, a, b) => { poly(c, a, [-1, 0.72, -0.28, -0.82, 0.1, -0.05, 0.38, -0.45, 1, 0.72]); poly(c, b, [-0.28, -0.82, -0.06, -0.38, -0.2, -0.2, -0.32, -0.36, -0.48, -0.18, -0.52, -0.31]); poly(c, b, [0.38, -0.45, 0.58, -0.07, 0.42, 0.04, 0.3, -0.1, 0.2, -0.02, 0.18, -0.16]); },
  KC: (c, a, b) => { flip(c, () => blob(c, b, 'M.2 -.42 C.5 -.42 .8 -.5 1.02 -.82 C1.02 -.3 .7 -.12 .25 -.1Z')); blob(c, a, 'M-.32 -.46 L.32 -.46 L.5 -.12 L.26 .12 L.2 .68 C.12 .9 -.12 .9 -.2 .68 L-.26 .12 L-.5 -.12Z'); ring(c, b, 0, 0.72, 0.15, 0.06, 0, Math.PI); },
  LV: (c, a, b) => { turned(c, 0.22, () => { c.fillStyle = a; c.beginPath(); c.roundRect(-0.72, -0.72, 1.44, 1.44, 0.24); c.fill(); for (const [x, y] of [[-0.36, -0.36], [0.36, -0.36], [0, 0], [-0.36, 0.36], [0.36, 0.36]]) disc(c, b, x, y, 0.15); }); },
  LAV: (c, a, b) => { ring(c, a, 0, 0, 0.8, 0.16); poly(c, b, [-0.52, -0.5, -0.2, -0.5, 0, 0.12, 0.2, -0.5, 0.52, -0.5, 0.14, 0.62, -0.14, 0.62]); for (const s of [-1, 0, 1]) turned(c, s * 0.5, () => poly(c, a, [-0.06, -1.05, 0.06, -1.05, 0, -0.62])); },
  DAL: (c, a, b) => { burst(c, a, 10, 0.52, 0.98); disc(c, b, 0, 0, 0.36); disc(c, a, 0, 0, 0.15); },
  NYE: (c, a, b) => { poly(c, a, [-0.62, 0.95, -0.62, 0.1, -0.42, 0.1, -0.42, -0.25, -0.22, -0.25, -0.22, -0.55, -0.06, -0.62, 0, -1.02, 0.06, -0.62, 0.22, -0.55, 0.22, -0.25, 0.42, -0.25, 0.42, 0.1, 0.62, 0.1, 0.62, 0.95]); for (const x of [-0.24, 0, 0.24]) poly(c, b, [x - 0.045, -0.1, x + 0.045, -0.1, x + 0.045, 0.95, x - 0.045, 0.95]); },
  PHI: (c, a, b) => { poly(c, b, [-0.5, -0.95, 0.5, -0.95, 0.5, -0.74, -0.5, -0.74]); blob(c, a, 'M-.3 -.7 L.3 -.7 C.46 -.2 .42 .2 .8 .52 L.8 .68 L-.8 .68 L-.8 .52 C-.42 .2 -.46 -.2 -.3 -.7Z'); disc(c, b, 0, 0.82, 0.14); line(c, b, 0.07, [0.18, 0.66, 0.1, 0.34, 0.24, 0.12, 0.14, -0.1]); },
  WAS: (c, a, b) => { poly(c, a, [-0.2, 0.72, -0.13, -0.68, 0, -1, 0.13, -0.68, 0.2, 0.72]); poly(c, b, [-0.75, 0.76, 0.75, 0.76, 0.75, 0.96, -0.75, 0.96]); flip(c, () => blob(c, a, 'M.34 .66 C.8 .4 .86 0 .72 -.36 C.68 0 .5 .2 .34 .3Z')); },
  CHI: (c, a, b) => { poly(c, a, [-0.85, -0.7, 0.85, -0.7, 0.85, 0.25, 0, 0.98, -0.85, 0.25]); poly(c, b, [-0.62, -0.32, 0.62, -0.32, 0.62, -0.1, -0.62, -0.1]); for (const x of [-0.66, 0.66]) disc(c, b, x, -0.53, 0.08); disc(c, b, 0, 0.62, 0.08); },
  DET: (c, a, b) => { gear(c, a, 9, 0.98); disc(c, b, 0, 0, 0.5); burst(c, a, 5, 0.1, 0.48); },
  GB: (c, a, b) => { for (const [y, w] of [[-0.95, 0.42], [-0.5, 0.62], [0, 0.84]]) poly(c, a, [0, y, w, y + 0.72, -w, y + 0.72]); poly(c, b, [-0.13, 0.72, 0.13, 0.72, 0.13, 1, -0.13, 1]); },
  MIN: (c, a, b) => { poly(c, b, [-0.07, -0.95, 0.07, -0.95, 0.07, 1, -0.07, 1]); flip(c, () => blob(c, a, 'M.07 -.62 C.4 -.62 .62 -.8 .82 -.95 C1 -.45 .98 .05 .74 .38 C.56 .12 .36 .02 .07 .02Z')); },
  ATL: (c, a, b) => { blob(c, a, 'M-.05 1 C-.8 .8 -.85 .15 -.45 -.25 C-.45 .02 -.35 .1 -.2 .12 C-.4 -.4 -.05 -.8 .3 -1 C.2 -.6 .45 -.45 .6 -.15 C.9 .4 .6 .95 -.05 1Z'); blob(c, b, 'M.02 .86 C-.38 .72 -.36 .35 -.08 .12 C-.02 .3 .1 .3 .14 .16 C.45 .45 .4 .78 .02 .86Z'); },
  CAR: (c, a, b) => { blob(c, a, 'M0 .02 C.42 .02 .62 .42 .52 .72 C.42 .98 .16 .8 0 .8 C-.16 .8 -.42 .98 -.52 .72 C-.62 .42 -.42 .02 0 .02Z'); for (const [x, y, r] of [[-0.68, -0.05, -0.4], [-0.27, -0.5, -0.12], [0.27, -0.5, 0.12], [0.68, -0.05, 0.4]]) { c.save(); c.translate(x, y); c.rotate(r); disc(c, a, 0, 0, 0.19, 0.28); poly(c, b, [-0.07, -0.26, 0.07, -0.26, 0, -0.52]); c.restore(); } },
  NO: (c, a, b) => { blob(c, a, 'M-1 -.12 L.3 -.14 C.6 -.16 .8 -.35 .95 -.6 L.95 .52 C.8 .26 .6 .1 .3 .08 L-1 .04Z'); for (const x of [-0.42, -0.17, 0.08]) poly(c, b, [x - 0.06, -0.5, x + 0.06, -0.5, x + 0.06, 0.42, x - 0.06, 0.42]); line(c, a, 0.12, [-0.72, 0, -0.62, 0.4, 0.2, 0.4, 0.32, 0]); },
  TB: (c, a, b) => { blob(c, a, 'M0 -.9 C.62 -.9 .82 -.5 .74 -.05 C.7 .2 .5 .24 .46 .42 L.42 .78 L-.42 .78 L-.46 .42 C-.5 .24 -.7 .2 -.74 -.05 C-.82 -.5 -.62 -.9 0 -.9Z'); disc(c, b, -0.3, -0.1, 0.2, 0.17); disc(c, b, 0.3, -0.1, 0.2, 0.17); poly(c, b, [0, 0.1, 0.1, 0.32, -0.1, 0.32]); for (const x of [-0.2, 0, 0.2]) poly(c, b, [x - 0.025, 0.5, x + 0.025, 0.5, x + 0.025, 0.78, x - 0.025, 0.78]); },
  ARI: (c, a, b) => { ring(c, a, -0.05, 0.05, 0.62, 0.24, -0.4, 3.6); for (let i = 0; i < 5; i++) { const an = 0.1 + i * 0.72; disc(c, b, -0.05 + Math.cos(an) * 0.62, 0.05 + Math.sin(an) * 0.62, 0.06); } blob(c, a, 'M.38 -.12 C.7 -.3 .6 -.7 .2 -.98 C.36 -.62 .28 -.4 .1 -.34Z'); },
  LAR: (c, a, b) => { poly(c, b, [-1, -0.36, 0.1, -0.24, 0.1, 0.24, -1, 0.36, -0.7, 0]); blob(c, a, 'M.1 -.62 L.5 -.5 C.86 -.34 1 -.16 1 0 C1 .16 .86 .34 .5 .5 L.1 .62Z'); for (const y of [-0.24, 0, 0.24]) line(c, b, 0.07, [0.26, y, 0.72, y * 0.8]); },
  SF: (c, a, b) => { turned(c, 0.72, () => { poly(c, b, [-0.08, -0.7, 0.08, -0.7, 0.1, 1, -0.1, 1]); blob(c, a, 'M-.98 -.32 C-.6 -.86 .6 -.86 .98 -.32 C.5 -.6 -.5 -.6 -.98 -.32Z'); }); },
  SEA: (c, a, b) => { for (const [y, w, x] of [[-0.78, 0.92, 0], [-0.4, 0.7, 0.1], [-0.02, 0.48, 0], [0.34, 0.3, -0.1], [0.68, 0.16, 0.02]]) blob(c, y === -0.4 || y === 0.34 ? b : a, `M${x - w} ${y} C${x - w * 0.5} ${y - 0.24} ${x + w * 0.5} ${y - 0.24} ${x + w} ${y} C${x + w * 0.5} ${y + 0.2} ${x - w * 0.5} ${y + 0.2} ${x - w} ${y}Z`); },
  // A ship's bow coming straight at you, and the ice giving way.
  TOR: (c, a, b) => { blob(c, a, 'M0 -.95 C.42 -.8 .62 -.62 .66 -.5 C.56 0 .3 .34 0 .56 C-.3 .34 -.56 0 -.66 -.5 C-.62 -.62 -.42 -.8 0 -.95Z'); poly(c, b, [-0.06, -0.7, 0.06, -0.7, 0.05, 0.36, -0.05, 0.36]); flip(c, () => { poly(c, b, [0.1, 0.62, 0.62, 0.16, 1, 0.42, 0.7, 0.62]); poly(c, a, [0.04, 0.78, 0.6, 0.72, 0.9, 0.6, 0.62, 0.96, 0.2, 1]); }); },
  // The tall hat.
  LDN: (c, a, b) => { blob(c, a, 'M-.6 .3 C-.78 -.5 -.5 -1 0 -1 C.5 -1 .78 -.5 .6 .3 C.3 .16 -.3 .16 -.6 .3Z'); blob(c, b, 'M-.56 .38 C-.3 .24 .3 .24 .56 .38 L.5 .56 C.3 .44 -.3 .44 -.5 .56Z'); flip(c, () => line(c, b, 0.07, [0.5, 0.5, 0.4, 0.82, 0.12, 0.96])); disc(c, a, 0, 0.72, 0.12); blob(c, b, 'M.36 -.9 C.8 -1 .86 -.5 .66 -.2 C.62 -.5 .52 -.7 .36 -.9Z'); },
  // A carnival mask with the feathers up.
  RIO: (c, a, b) => { for (let i = -3; i <= 3; i++) turned(c, i * 0.3, () => blob(c, i % 2 ? b : a, 'M0 0 C-.2 -.4 -.17 -.85 0 -1.08 C.17 -.85 .2 -.4 0 0Z')); blob(c, a, 'M-1 .02 C-.55 -.16 -.2 .02 0 .1 C.2 .02 .55 -.16 1 .02 C.98 .55 .55 .82 .16 .56 C.08 .5 -.08 .5 -.16 .56 C-.55 .82 -.98 .55 -1 .02Z'); flip(c, () => blob(c, b, 'M.24 .34 C.4 .1 .62 .12 .74 .26 C.6 .48 .38 .5 .24 .34Z')); },
  // Something very large with its mouth open.
  TOK: (c, a, b) => { blob(c, a, 'M-.95 .95 C-1 .2 -.8 -.5 -.2 -.72 C.2 -.86 .7 -.72 1 -.36 L.94 -.12 L.1 -.02 C.02 .12 .1 .24 .24 .26 L.86 .3 L.74 .56 C.4 .78 .06 .74 -.08 .95Z'); for (const [x, y] of [[-0.86, -0.18], [-0.6, -0.56], [-0.24, -0.82]]) { c.save(); c.translate(x, y); c.rotate(-0.95 + (x + 0.86) * 1.1); poly(c, b, [-0.16, 0.08, 0.16, 0.08, 0, -0.34]); c.restore(); } for (const x of [0.3, 0.52, 0.74]) poly(c, b, [x - 0.08, -0.05, x + 0.08, -0.07, x + 0.01, 0.12]); disc(c, b, 0.18, -0.46, 0.1); },
  // The only evidence there is.
  VAN: (c, a, b) => { turned(c, 0.16, () => { blob(c, a, 'M-.1 -.36 C.34 -.44 .52 -.1 .4 .2 C.32 .44 .36 .6 .3 .82 C.2 1.06 -.2 1.06 -.3 .8 C-.38 .5 -.3 .3 -.42 .04 C-.5 -.18 -.4 -.32 -.1 -.36Z'); for (const [x, y, r] of [[-0.42, -0.56, 0.2], [-0.12, -0.7, 0.15], [0.12, -0.7, 0.13], [0.33, -0.6, 0.12], [0.5, -0.44, 0.1]]) disc(c, b, x, y, r, r * 1.15); }); },
  // The mask.
  MEX: (c, a, b) => { blob(c, a, 'M0 -1 C.55 -1 .8 -.6 .76 -.05 C.72 .5 .42 .98 0 1 C-.42 .98 -.72 .5 -.76 -.05 C-.8 -.6 -.55 -1 0 -1Z'); flip(c, () => blob(c, b, 'M.1 -.1 C.2 -.46 .56 -.56 .66 -.3 C.62 .06 .3 .16 .1 -.1Z')); blob(c, b, 'M-.34 .44 C-.16 .3 .16 .3 .34 .44 C.26 .72 -.26 .72 -.34 .44Z'); poly(c, b, [0, -0.96, 0.16, -0.6, 0, -0.38, -0.16, -0.6]); flip(c, () => disc(c, a, 0.38, -0.2, 0.1)); },
  // Horns, and a cape going past them.
  MAD: (c, a, b) => { flip(c, () => blob(c, b, 'M.16 -.12 C.6 -.12 .84 -.4 .7 -.98 C1.12 -.5 .98 .16 .2 .18Z')); blob(c, a, 'M-.24 -.16 L.24 -.16 L.34 .12 C.3 .3 .24 .5 .16 .62 L-.16 .62 C-.24 .5 -.3 .3 -.34 .12Z'); blob(c, b, 'M-.95 .5 C-.5 .28 -.2 .98 .2 .7 C.5 .5 .74 .56 .98 .72 C.6 .78 .4 1.02 0 1.02 C-.4 1.04 -.6 .72 -.95 .5Z'); },
  // A big one.
  MUN: (c, a, b) => { c.fillStyle = a; c.beginPath(); c.roundRect(-0.66, -0.4, 1.02, 1.36, 0.12); c.fill(); ring(c, a, 0.42, 0.28, 0.36, 0.16, -1.5, 1.5); for (const x of [-0.42, -0.15, 0.12]) poly(c, b, [x - 0.06, -0.12, x + 0.06, -0.12, x + 0.06, 0.74, x - 0.06, 0.74]); for (const [x, y, r] of [[-0.56, -0.5, 0.24], [-0.24, -0.66, 0.28], [0.12, -0.6, 0.26], [0.34, -0.42, 0.18]]) disc(c, b, x, y, r); },
};

/** The clubs that folded, and the team that never was. */
Object.assign(MARKS, {
  AKR: (c, a, b) => { blob(c, a, 'M-1 -.12 C-.7 -.62 .55 -.66 1 -.1 C.55 .42 -.7 .38 -1 -.12Z'); poly(c, b, [-0.98, -0.12, -0.72, -0.62, -0.5, -0.46, -0.6, -0.12, -0.5, 0.22, -0.72, 0.4]); poly(c, b, [-0.22, 0.38, 0.4, 0.36, 0.3, 0.66, -0.12, 0.66]); line(c, b, 0.06, [-0.4, -0.12, 0.86, -0.12]); },
  SCR: (c, a, b) => { ring(c, b, 0, -0.62, 0.3, 0.09, Math.PI, TAU); poly(c, b, [-0.42, -0.62, 0.42, -0.62, 0.3, -0.38, -0.3, -0.38]); poly(c, b, [-0.46, 0.66, 0.46, 0.66, 0.46, 0.92, -0.46, 0.92]); blob(c, a, 'M-.34 -.32 L.34 -.32 C.56 .02 .56 .3 .36 .6 L-.36 .6 C-.56 .3 -.56 .02 -.34 -.32Z'); blob(c, b, 'M0 -.18 C.28 .1 .26 .46 0 .5 C-.26 .46 -.28 .1 0 -.18Z'); },
  BKN: (c, a, b) => { flip(c, () => { poly(c, a, [0.42, -0.86, 0.66, -0.86, 0.66, 0.9, 0.42, 0.9]); line(c, b, 0.07, [0.54, -0.72, 1.02, 0.18]); }); ring(c, b, 0, -1.05, 0.98, 0.08, 0.92, Math.PI - 0.92); poly(c, a, [-1, 0.2, 1, 0.2, 1, 0.4, -1, 0.4]); for (const x of [-0.24, 0, 0.24]) line(c, b, 0.045, [x, -0.08, x, 0.2]); },
  BTE: (c, a, b) => { for (const s of [-0.46, 0, 0.46]) { c.fillStyle = a; c.beginPath(); c.roundRect(s - 0.2, -0.28, 0.4, 1.2, 0.08); c.fill(); } poly(c, b, [-0.7, 0.16, 0.7, 0.16, 0.7, 0.42, -0.7, 0.42]); line(c, b, 0.07, [0, -0.28, 0.06, -0.5, 0.3, -0.58, 0.42, -0.72], 'round'); c.save(); c.translate(0.5, -0.82); burst(c, a, 8, 0.1, 0.26); c.restore(); },
  STL: (c, a, b) => { poly(c, a, [-1, 0.3, 0.9, 0.3, 0.62, 0.72, -0.8, 0.72]); poly(c, b, [-0.7, -0.06, 0.6, -0.06, 0.6, 0.24, -0.7, 0.24]); poly(c, a, [-0.5, -0.34, 0.36, -0.34, 0.36, -0.12, -0.5, -0.12]); for (const x of [-0.3, 0.06]) { poly(c, b, [x - 0.08, -0.92, x + 0.08, -0.92, x + 0.08, -0.38, x - 0.08, -0.38]); disc(c, a, x + 0.16, -0.98, 0.14, 0.1); } ring(c, b, -0.72, 0.42, 0.26, 0.1); blob(c, a, 'M-1 .86 C-.6 .76 -.4 .98 0 .86 C.4 .76 .6 .98 1 .86 L1 .98 L-1 .98Z'); },
  LGD: (c, a, b) => { flip(c, () => { for (let i = 0; i < 5; i++) { const an = 0.35 + i * 0.5; c.save(); c.translate(Math.sin(an) * 0.78, Math.cos(an) * 0.78); c.rotate(-an + 1.1); disc(c, b, 0, 0, 0.11, 0.25); c.restore(); } }); burst(c, a, 5, 0.24, 0.6); },
});

/** Draw a team's mark centred at x, y with half-size r. */
export function drawMark(ctx, teamIdx, x, y, r, main, second) {
  if (emblem(ctx, markCell(teamIdx), x, y, r)) return;
  const fn = MARKS[TEAMS[teamIdx]?.abbr];
  if (!fn) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  fn(ctx, main, second);
  ctx.restore();
}

/** Transparent full-colour helmet marks. Eight across, and as many rows as it takes. */
export const MARK_ROWS = Math.ceil((TEAMS.length + GHOSTS.length) / 8);
/** Which cell a team is in. The clubs that folded come after the forty. */
export const markCell = (i) => (i < 0 ? TEAMS.length + GHOSTS.indexOf(i) : i);
export function markAtlas(cell = 160) {
  const c = canvas(cell * 8, cell * MARK_ROWS);
  const x = c.getContext('2d');
  for (const i of [...TEAMS.keys(), ...GHOSTS]) {
    const at = markCell(i);
    drawMark(x, i, ((at % 8) + 0.5) * cell, (Math.floor(at / 8) + 0.5) * cell, cell * 0.485, TEAMS[i].accent, TEAMS[i].color);
  }
  return c;
}

/** Jersey digits: red is the numeral, green the numeral plus its outline. */
export function digitAtlas(cell = 128) {
  const c = canvas(cell * 10, cell * 1.5);
  const x = c.getContext('2d');
  x.fillStyle = '#000';
  x.fillRect(0, 0, c.width, c.height);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.lineJoin = 'miter';
  x.miterLimit = 3;
  x.font = `900 ${cell * 1.28}px "Arial Black", Impact, sans-serif`;
  for (let i = 0; i < 10; i++) {
    x.save();
    x.translate((i + 0.5) * cell, cell * 0.79);
    x.scale(0.86, 1);
    x.strokeStyle = '#0f0';
    x.lineWidth = cell * 0.17;
    x.strokeText(String(i), 0, 0);
    x.fillStyle = '#ff0';
    x.fillText(String(i), 0, 0);
    x.restore();
  }
  return c;
}

// =================================================================================================
// THE FIELD'S PAINT. Alpha is how much paint there is; the shader lets the grass come through it.
// =================================================================================================

export function fieldPaint(homeIdx, ppy = 32) {
  const W = Math.round(FIELD.WIDTH * ppy);
  const H = Math.round(120 * ppy);
  const c = canvas(W, H);
  const x = c.getContext('2d');
  const t = TEAMS[homeIdx];
  // Canvas y runs down and the field runs up, so work in field yards with y flipped.
  x.setTransform(ppy, 0, 0, -ppy, 0, 110 * ppy);
  const text = (s, px, py, size, col, turn, edge = null, stretch = 1) => {
    x.save();
    x.translate(px, py);
    x.rotate(turn);
    x.scale(stretch, -1);
    x.font = `900 ${size}px "Arial Black", Impact, sans-serif`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    if (edge) { x.strokeStyle = edge; x.lineWidth = size * 0.16; x.lineJoin = 'round'; x.strokeText(s, 0, size * 0.04); }
    x.fillStyle = col;
    x.fillText(s, 0, size * 0.04);
    x.restore();
  };

  // End zones: the home team's, both of them, as on a real field.
  for (const [y0, turn] of [[-10, 0], [100, Math.PI]]) {
    x.fillStyle = t.endzone;
    x.fillRect(0, y0, FIELD.WIDTH, 10);
    x.save();
    x.beginPath();
    x.rect(0, y0, FIELD.WIDTH, 10);
    x.clip();
    const wash = x.createLinearGradient(0, y0, 0, y0 + 10);
    wash.addColorStop(0, t.dark);
    wash.addColorStop(0.5, t.color);
    wash.addColorStop(1, t.dark);
    x.fillStyle = wash;
    x.globalAlpha = 0.68;
    x.fillRect(0, y0, FIELD.WIDTH, 10);
    x.translate(FIELD.WIDTH / 2, y0 + 5);
    x.rotate(turn);
    for (const side of [-1, 1]) {
      x.save();
      x.scale(side, 1);
      for (let i = 0; i < 4; i++) {
        const at = 17.5 + i * 2.4;
        x.globalAlpha = 0.14 + i * 0.19;
        x.fillStyle = t.accent;
        x.beginPath();
        x.moveTo(at, 0); x.lineTo(at + 3, 5); x.lineTo(at + 4.6, 5);
        x.lineTo(at + 1.6, 0); x.lineTo(at + 4.6, -5); x.lineTo(at + 3, -5);
        x.fill();
      }
      x.restore();
      x.fillStyle = t.accent;
      x.fillRect(-26.67, side * 4.5 - 0.12, FIELD.WIDTH, 0.24);
    }
    const word = (y0 < 0 ? t.city : t.name).toUpperCase();
    x.globalAlpha = 1;
    x.font = '900 7px "Arial Black", Impact, sans-serif';
    const stretch = Math.min(1.7, 33 / x.measureText(word).width);
    text(word, 0.15, -0.3, 7, t.dark, 0, '#070c19', stretch);
    text(word, 0, 0.07, 7, t.accent, 0, t.dark, stretch);
    x.restore();
  }
  // A shield with three tapered wings on either side, in the home colours.
  x.save();
  x.translate(FIELD.WIDTH / 2, 50);
  x.scale(1, -1);
  for (const side of [-1, 1]) {
    x.save();
    x.scale(side, 1);
    for (let j = 0; j < 3; j++) {
      const y = j * 2.1 - 3.5;
      const edge = 14 - j * 1.7;
      poly(x, j === 1 ? t.accent : t.endzone, [5, y, edge, y, edge - 1.45, y + 1.64, 5, y + 1.64]);
    }
    x.restore();
  }
  for (const col of ['#f8f6e9', t.dark, t.accent, t.endzone]) {
    poly(x, col, [-7.8, -6, 0, -7.4, 7.8, -6, 6.65, 2.9, 0, 8.1, -6.65, 2.9]);
    x.scale(0.946, 0.946);
  }
  drawMark(x, homeIdx, 0, -0.95, 6.4, t.accent, lum(t.color) > 0.18 ? t.color : '#e9e9e4');
  x.restore();

  // Numbers, turned to face the sidelines the way they are on a real field.
  for (let y = 10; y <= 90; y += 10) {
    const n = y <= 50 ? y : 100 - y;
    for (const [px, turn] of [[9, -Math.PI / 2], [FIELD.WIDTH - 9, Math.PI / 2]]) {
      const dir = turn < 0 ? 1 : -1;
      const s = String(n);
      text(s[0], px, y + 1.35 * dir, 3.6, '#f4f6f2', turn);
      text(s[1], px, y - 1.35 * dir, 3.6, '#f4f6f2', turn);
      if (n < 50) {
        // An arrow toward the nearer goal line.
        const up = y > 50 ? 1 : -1;
        x.fillStyle = '#f4f6f2';
        x.beginPath();
        x.moveTo(px - dir * 0.9 - 0.35, y + up * 2.9);
        x.lineTo(px - dir * 0.9 + 0.35, y + up * 2.9);
        x.lineTo(px - dir * 0.9, y + up * 3.7);
        x.fill();
      }
    }
  }
  return c;
}

export function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}

// =================================================================================================
// BOARDS
// =================================================================================================

const ADS = ['GRIDIRON BLITZ', 'BIG DADDY BRISKET', 'NO PENALTIES. EVER.', 'TURBO COLA', 'MOOSE JAW TRUCKS', 'HIT SOMEBODY',
  'DISCOUNT HELMETS', 'ROCKET WINGS', 'KNUCKLE INSURANCE', 'THIRTY FOR A FIRST'];

/** The ring of LED between the decks. Tiles horizontally. */
export function ribbon(homeIdx, w = 4096, h = 64) {
  const c = canvas(w, h);
  const x = c.getContext('2d');
  const t = TEAMS[homeIdx];
  x.fillStyle = '#04060a';
  x.fillRect(0, 0, w, h);
  x.font = `900 ${h * 0.62}px "Arial Black", Impact, sans-serif`;
  x.textBaseline = 'middle';
  x.fillStyle = t.color;
  x.fillRect(0, 0, w, 4);
  x.fillStyle = t.accent;
  x.fillRect(0, h - 4, w, 4);
  let at = 30;
  let i = 0;
  while (true) {
    const s = i % 2 ? ADS[i % ADS.length] : `${t.name.toUpperCase()}`;
    const wide = x.measureText(s).width + 150;
    if (at + wide > w) break;
    x.fillStyle = i % 2 ? '#dfe7f5' : lum(t.color) > 0.22 ? t.color : t.accent;
    x.fillText(s, at + 90, h * 0.54);
    drawMark(x, homeIdx, at + 45, h / 2, h * 0.36, t.accent, t.color);
    at += wide;
    i++;
  }
  return c;
}

/** The field-level wall. Padding in the team colour with a sponsor every so often. */
export function wallPaint(homeIdx, w = 2048, h = 64) {
  const c = canvas(w, h);
  const x = c.getContext('2d');
  const t = TEAMS[homeIdx];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const alt = i % 2;
    x.fillStyle = alt ? t.dark : t.endzone;
    x.fillRect((i * w) / n, 0, w / n, h);
    x.fillStyle = alt ? '#e8e8e2' : t.accent;
    x.font = `900 ${h * 0.44}px "Arial Black", Impact, sans-serif`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(alt ? ADS[(i * 3) % ADS.length] : t.name.toUpperCase(), ((i + 0.5) * w) / n, h * 0.54, w / n - 20);
  }
  x.fillStyle = 'rgba(255,255,255,0.35)';
  x.fillRect(0, 0, w, 4);
  return c;
}

/** The big screen. Redrawn only when something on it changes. */
export function createBoard(w = 1024, h = 400) {
  const c = canvas(w, h);
  const x = c.getContext('2d');
  let key = '';
  return {
    canvas: c,
    /** @returns {boolean} whether it was repainted */
    paint(teams, score, line, sub) {
      const k = `${haveBadges()}|${teams}|${score}|${line}|${sub}`;
      if (k === key) return false;
      key = k;
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#0b1322');
      g.addColorStop(1, '#04070d');
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
      x.textBaseline = 'middle';
      teams.forEach((ti, i) => {
        const t = TEAMS[ti];
        const x0 = i ? w - 340 : 0;
        x.fillStyle = t.endzone;
        x.fillRect(x0, 0, 340, h);
        drawMark(x, ti, x0 + 170, 120, 84, t.accent, lum(t.color) > 0.12 ? t.color : '#e9e9e4');
        x.fillStyle = '#fff';
        x.textAlign = 'center';
        x.font = '900 128px "Arial Black", Impact, sans-serif';
        x.fillText(String(score[i]), x0 + 170, 300);
      });
      x.textAlign = 'center';
      x.fillStyle = '#ffd23f';
      x.font = '900 58px "Arial Black", Impact, sans-serif';
      x.fillText(line, w / 2, 130, 320);
      x.fillStyle = '#dfe7f5';
      x.font = '900 40px "Arial Black", Impact, sans-serif';
      x.fillText(sub, w / 2, 250, 320);
      return true;
    },
  };
}

/** The strip under the video boards: what you are looking at, and the score. */
export function createCaption(w = 1024, h = 66) {
  const c = canvas(w, h);
  const x = c.getContext('2d');
  let key = '';
  return {
    canvas: c,
    paint(teams, score, tag, hot) {
      const k = `${teams}|${score}|${tag}|${hot}`;
      if (k === key) return false;
      key = k;
      x.fillStyle = '#060a12';
      x.fillRect(0, 0, w, h);
      x.textBaseline = 'middle';
      x.font = `900 ${h * 0.66}px "Arial Black", Impact, sans-serif`;
      teams.forEach((ti, i) => {
        const t = TEAMS[ti];
        const x0 = i ? w - 260 : 0;
        x.fillStyle = t.endzone;
        x.fillRect(x0, 0, 260, h);
        x.fillStyle = '#fff';
        x.textAlign = i ? 'right' : 'left';
        x.fillText(t.abbr, i ? w - 16 : 16, h * 0.54);
        x.textAlign = i ? 'left' : 'right';
        x.fillStyle = '#ffd23f';
        x.fillText(String(score[i]), i ? x0 + 16 : 244, h * 0.54);
      });
      x.textAlign = 'center';
      x.fillStyle = hot ? '#ff4b3a' : '#e8eef8';
      x.fillText(tag, w / 2, h * 0.54, 480);
      return true;
    },
  };
}

const CARD = ['#f6f4ec', '#f6f4ec', '#fff04a', '#ff8fc0', '#8ff0a8', '#ffb347', '#c9a26d', '#9fd8ff'];
const PENS = ['#111', '#b3121d', '#0b2f8a', '#111', '#5b1486', '#0a5c2a'];
const HANDS = ['"Segoe Print", "Comic Sans MS", cursive', '"Comic Sans MS", cursive', 'Impact, "Arial Black", sans-serif', '"Ink Free", "Segoe Print", cursive', '"Arial Black", sans-serif'];

/** A sheet of hand-lettered signs, one per cell. */
export function signAtlas(texts, cols, rows, teams) {
  const W = 400;
  const H = 200;
  const c = canvas(W * cols, H * rows);
  const x = c.getContext('2d');
  const rnd = mulberry32(77 + texts.length);
  const own = teams.map((i) => TEAMS[i]);
  texts.slice(0, cols * rows).forEach((text, i) => {
    const x0 = (i % cols) * W;
    const y0 = Math.floor(i / cols) * H;
    x.save();
    x.beginPath();
    x.rect(x0, y0, W, H);
    x.clip();
    const team = rnd() < 0.24 ? own[0] : null;
    const bg = team ? (lum(team.color) > 0.02 ? team.color : team.accent) : CARD[Math.floor(rnd() * CARD.length)];
    x.fillStyle = bg;
    x.fillRect(x0, y0, W, H);
    x.fillStyle = 'rgba(0,0,0,0.05)';
    for (let k = 0; k < 5; k++) x.fillRect(x0, y0 + rnd() * H, W, 1 + rnd() * 3);
    const pen = team ? (lum(bg) > 0.35 ? '#111' : '#fff') : PENS[Math.floor(rnd() * PENS.length)];
    x.fillStyle = pen;
    x.strokeStyle = pen;
    if (rnd() < 0.35) { x.lineWidth = 6; x.strokeRect(x0 + 9, y0 + 9, W - 18, H - 18); }
    const face = HANDS[Math.floor(rnd() * HANDS.length)];
    // Break it into the number of lines that lets the letters be biggest.
    const words = text.split(' ');
    let best = null;
    for (let n = 1; n <= Math.min(4, words.length); n++) {
      const lines = [];
      let line = '';
      const target = text.length / n;
      for (const w of words) {
        if (line && lines.length < n - 1 && (line + ' ' + w).length > target + 1.5) { lines.push(line); line = w; } else line = line ? `${line} ${w}` : w;
      }
      lines.push(line);
      x.font = `900 100px ${face}`;
      const wide = Math.max(...lines.map((l) => x.measureText(l).width));
      const size = Math.min((100 * (W - 48)) / wide, (H - 30) / (lines.length * 1.05), 96);
      if (!best || size > best.size) best = { size, lines };
    }
    x.font = `900 ${best.size}px ${face}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    best.lines.forEach((l, k) => {
      x.save();
      x.translate(x0 + W / 2 + (rnd() - 0.5) * 8, y0 + H / 2 + (k - (best.lines.length - 1) / 2) * best.size * 1.05 + best.size * 0.05);
      x.rotate((rnd() - 0.5) * 0.05);
      x.fillText(l, 0, 0, W - 34);
      x.restore();
    });
    x.restore();
  });
  return c;
}

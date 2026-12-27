import { nightness } from './world.js';
import { FIELD, CAM, VIEW_W, STADIUM } from '../tuning.js';
import { clamp, lerp } from '../core/mathx.js';
import { uniformFor, lookFor, ballVisual } from '../core/draw.js';
import { drawHeightOf, girthOf } from '../data/bodies.js';
import { TEAMS, kitFor } from '../data/teams.js';
import { landingSpot } from '../game/ball.js';
import { mutatorOn } from '../game/settings.js';
import { createRenderer, LOOK_TEXELS } from './renderer.js';
import { createRig, animateBody, animateCivilian, solve } from './skeleton.js';
import { lum, markCell } from './paint.js';
import { createPlayback } from './replay.js';
import { SIGNS, ADULT_SIGNS } from '../data/signs.js';
import { saltLead, tone } from '../data/salt.js';
import { rosterFor } from '../data/roster.js';

/**
 * THE GAME, AS SEEN. Reads `state` and turns it into a view for gl/renderer.js: who is on screen,
 * how each of them is standing, what they are wearing, where the ball is, what is on fire.
 *
 * It only ever READS the game. Everything it remembers between frames is its own.
 */

const hexCache = new Map();
/** '#rrggbb' or 'rgb(r,g,b)' to 0..1. */
export function rgb01(c) {
  let v = hexCache.get(c);
  if (v) return v;
  if (c[0] === '#') { const n = parseInt(c.slice(1), 16); v = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
  else v = c.match(/[\d.]+/g).slice(0, 3).map((k) => k / 255);
  hexCache.set(c, v);
  return v;
}

// =================================================================================================
// DRESS
// =================================================================================================

const put = (a, i, c, w = 1) => { const v = typeof c === 'string' ? rgb01(c) : c; a.set([v[0], v[1], v[2], w], i * 4); };

const dressed = new Map();
/** The palette row and the list of mesh parts for a player. Cached per man per uniform. */
export function dressPlayer(e, teamIdx) {
  const key = `${teamIdx}|${e.color}|${e.colorAccent}|${e.kit?.id || ''}|${e.name?.last || ''}|${e.name?.first || ''}|${e.num}|${e.role}`;
  let d = dressed.get(key);
  if (d) return d;
  const u = uniformFor(e);
  const l = lookFor(e);
  const a = new Float32Array(LOOK_TEXELS * 4);
  const glove = l.glove === 'white' ? '#e9e9e6' : l.glove === 'team' ? u.helmet : u.numberEdge;
  put(a, 0, e.color); put(a, 1, u.pants); put(a, 2, u.helmet); put(a, 3, l.skin); put(a, 4, u.socks);
  put(a, 5, l.cleat === 'white' ? '#e6e7e8' : '#17171b'); put(a, 6, glove); put(a, 7, u.mask); put(a, 8, u.numberEdge);
  put(a, 9, l.sleeve === 'dark' ? u.numberEdge : l.sleeve === 'white' ? '#eceeef' : l.skin);
  put(a, 10, '#0c1018'); put(a, 11, l.hair?.color || '#1a1310'); put(a, 12, '#f0f0ec'); put(a, 13, l.skin);
  put(a, 14, u.helmet); put(a, 15, '#101114'); put(a, 16, u.stripe); put(a, 17, u.pantsStripe); put(a, 18, u.sockBand);
  put(a, 19, u.sleeveBand); put(a, 20, e.colorAccent); put(a, 21, u.numberEdge);
  a.set([e.num ?? -1, markCell(teamIdx), 0, 0], 22 * 4);
  a.set([0, 0, 0, ((e.num ?? 7) * 37 % 10) / 10], 23 * 4);
  put(a, 26, lum(u.helmet) > 0.55 ? '#1b1e24' : '#f1f1ec');
  const parts = ['body', 'shell', 'hardware', `mask_${l.mask}`];
  if (l.visor === 'tint' || e.star || e.num % 3 === 0) parts.push('visor');
  if (l.hair) parts.push('hair');
  if (l.towel) parts.push('towel');
  d = { look: a, parts };
  if (dressed.size > 900) dressed.clear();
  dressed.set(key, d);
  return d;
}

/** A civilian. `o`: { outfit: 'ref'|'suit'|'coach', main, second, tie, pants, skin, hair, extras } */
export function dressCivilian(o) {
  const a = new Float32Array(LOOK_TEXELS * 4);
  const kind = { ref: 1, suit: 2, coach: 3 }[o.outfit];
  put(a, 0, o.main || '#20242c'); put(a, 1, o.pants || '#1b1d22'); put(a, 3, o.skin); put(a, 4, o.pants || '#1b1d22'); put(a, 5, '#121215');
  put(a, 6, o.skin); put(a, 8, '#15151a'); put(a, 9, kind === 1 ? '#17181b' : o.main || '#20242c'); put(a, 11, o.hair || '#241a14'); put(a, 13, o.skin);
  put(a, 14, o.cap || '#17181b'); put(a, 15, '#15171c'); put(a, 24, o.second || '#f1f1ee'); put(a, 25, o.tie || '#8d1f2b');
  a.set([-1, 0, 0, 0], 22 * 4);
  a.set([0, kind, 0, 0], 23 * 4);
  return { look: a, parts: ['body', ...(o.parts || [])] };
}

const SKINS = ['#e3b28c', '#cf9a72', '#9b6443', '#7f4e33', '#643b26', '#f2cdb0'];
const HAIRS = ['#1b1512', '#3a2a1e', '#6d5a48', '#a7a29a', '#2a1c12'];

// =================================================================================================
// PARTICLES
// =================================================================================================

const MAX_P = 1900;

function createParticles() {
  const list = [];
  const add = (p) => { if (list.length < MAX_P) list.push(p); };
  const r = (a, b) => a + Math.random() * (b - a);
  return {
    list, add, ground: null,
    /** Turf and dirt thrown up. */
    divot(x, y, n, force = 1) {
      for (let i = 0; i < n; i++) {
        const a = r(0, 6.28);
        const s = r(0.6, 3.4) * force;
        const g = Math.random() < 0.7;
        const c = this.ground === 'snow' && Math.random() < 0.8 ? [0.86, 0.9, 0.97] : this.ground === 'rain' && Math.random() < 0.6 ? [0.5, 0.57, 0.64] : g ? [0.12, 0.3, 0.1] : [0.24, 0.17, 0.08];
        add({ k: 2, x, y, z: 0.05, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: r(2, 6.5) * force, g: 20, d: 0.6, t: 0, life: r(0.45, 0.95), size: r(0.025, 0.065), c, a: 1, add: 0, sp: r(-14, 14), rot: r(0, 6) });
      }
    },
    /** Water jumping out of the grass, or a puff of powder. `way` is where he was going. */
    splash(x, y, n, force = 1, vx = 0, vy = 0) {
      const snow = this.ground === 'snow';
      for (let i = 0; i < n; i++) {
        const a = r(0, 6.28);
        const s = r(0.5, 2.6) * force;
        const v = { x: x + r(-0.2, 0.2), y: y + r(-0.15, 0.15), z: 0.04, vx: Math.cos(a) * s + vx * 0.35, vy: Math.sin(a) * s + vy * 0.35, t: 0, add: 0, rot: r(0, 6) };
        if (snow) add({ ...v, k: 1, vz: r(0.6, 2.4) * force, g: 1.6, d: 2.2, life: r(0.5, 1.1), size: r(0.1, 0.26) * force, grow: 2, c: [0.9, 0.94, 1], a: 0.3, sp: r(-1, 1) });
        else add({ ...v, k: 0, vz: r(1.6, 4.6) * force, g: 15, d: 0.4, life: r(0.25, 0.6), size: r(0.02, 0.05), stretch: 1.8, c: [0.78, 0.86, 0.97], a: 0.75, sp: 0 });
      }
      if (!snow) add({ k: 11, x, y, z: 0.03, vx: 0, vy: 0, vz: 0, g: 0, d: 0, t: 0, life: 0.45, size: 0.12, grow: 3.4 * force, c: [0.7, 0.78, 0.88], a: 0.4, add: 0, rot: 0, sp: 0 });
    },
    dust(x, y, n, force = 1, z = 0.1) {
      for (let i = 0; i < n; i++) {
        const a = r(0, 6.28);
        const s = r(0.4, 2.2) * force;
        add({ k: 1, x, y, z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: r(0.3, 1.5), g: 0, d: 2.4, t: 0, life: r(0.45, 0.95), size: r(0.18, 0.4) * force, grow: 1.6, c: [0.52, 0.56, 0.44], a: 0.2, add: 0, sp: r(-1, 1), rot: r(0, 6) });
      }
    },
    breath(x, y, z, way, vx, vy) {
      const [fx_, fy] = [Math.sin(way), Math.cos(way)];
      for (let i = 0; i < 3; i++) add({ k: 1, x: x + fx_ * 0.24, y: y + fy * 0.24, z, vx: vx * 0.6 + fx_ * r(0.5, 1), vy: vy * 0.6 + fy * r(0.5, 1), vz: r(0.05, 0.35), g: 0, d: 2, t: -i * 0.05, life: r(0.6, 1), size: r(0.07, 0.12), grow: 2.4, c: [0.85, 0.9, 1], a: 0.15, add: 0, sp: r(-1, 1), rot: r(0, 6) });
    },
    /** The bang of a big one: hot sparks, a flash and a ring running out along the turf. */
    impact(x, y, z, force) {
      const n = Math.round(14 + force * 26);
      for (let i = 0; i < n; i++) {
        const a = r(0, 6.28);
        const e = r(-0.2, 1.1);
        const s = r(4, 15) * (0.5 + force * 0.5);
        add({ k: 3, x, y, z, vx: Math.cos(a) * Math.cos(e) * s, vy: Math.sin(a) * Math.cos(e) * s, vz: Math.sin(e) * s, g: 14, d: 3.2, t: 0, life: r(0.16, 0.5), size: r(0.03, 0.065), stretch: 5, along: 1, c: Math.random() < 0.5 ? [2.2, 1.7, 0.7] : [2.2, 2.1, 2], a: 1, add: 1, rot: 0, sp: 0 });
      }
      add({ k: 0, x, y, z, vx: 0, vy: 0, vz: 0, g: 0, d: 0, t: 0, life: 0.16, size: 1.5 + force * 1.7, c: [2.4, 2.1, 1.5], a: 0.95, add: 1, rot: 0, sp: 0 });
      add({ k: 11, x, y, z: 0.04, vx: 0, vy: 0, vz: 0, g: 0, d: 0, t: 0, life: 0.42, size: 0.6, grow: 9 * force, c: [1.6, 1.45, 1], a: 0.8, add: 1, rot: 0, sp: 0 });
      this.dust(x, y, 5 + Math.round(force * 7), 1 + force);
      this.divot(x, y, 6 + Math.round(force * 12), 0.8 + force * 0.5);
    },
    fire(e, dt) {
      let n = dt * 62 + Math.random();
      while (n >= 1) {
        n--;
        const a = r(0, 6.28);
        const h = Math.random();
        add({ k: 1, x: e.dx + Math.cos(a) * 0.3, y: e.dy + Math.sin(a) * 0.3, z: e.dz + 0.15 + h * 1.65, vx: e.vx * 0.35 + r(-0.4, 0.4), vy: e.vy * 0.35 + r(-0.4, 0.4), vz: r(1.6, 3.6), g: -2, d: 1.2, t: 0, life: r(0.22, 0.5), size: r(0.16, 0.34), grow: -0.45, c: h < 0.4 ? [2.2, 0.8, 0.12] : [1.9, 0.42, 0.05], a: 0.62, add: 1, rot: r(0, 6), sp: r(-5, 5) });
      }
      if (Math.random() < dt * 22) add({ k: 2, x: e.dx, y: e.dy, z: e.dz + r(0.6, 1.9), vx: r(-1, 1), vy: r(-1, 1), vz: r(2, 5), g: -1, d: 0.8, t: 0, life: r(0.5, 1.1), size: 0.022, c: [2.4, 1.1, 0.2], a: 1, add: 1, rot: 0, sp: 6 });
    },
    confetti(cam, colors, dt) {
      let n = dt * 230;
      while (n > 0) {
        n--;
        const c = colors[Math.floor(Math.random() * colors.length)];
        add({ k: 2, x: cam.x + r(-20, 20), y: cam.y + r(-4, 42), z: r(9, 17), vx: r(-1, 1), vy: r(-1, 1), vz: r(-2.6, -1.4), g: 0, d: 0, t: 0, life: r(3.5, 6), size: r(0.05, 0.085), stretch: 1.7, c, a: 1, add: 0, rot: r(0, 6), sp: r(-7, 7), flutter: r(1, 4) });
      }
    },
    step(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.t += dt;
        if (p.t >= p.life) { list[i] = list[list.length - 1]; list.pop(); continue; }
        const f = Math.exp(-p.d * dt);
        p.vx *= f; p.vy *= f;
        if (p.g >= 0) p.vz = p.vz * (p.d > 2 ? f : 1) - p.g * dt; else p.vz *= f;
        p.x += p.vx * dt + (p.flutter ? Math.sin(p.t * p.flutter * 2) * dt : 0);
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.z < 0.02 && p.k < 10) { p.z = 0.02; p.vz *= -0.25; p.vx *= 0.5; p.vy *= 0.5; if (p.flutter) { p.sp = 0; p.vz = 0; } }
        p.rot += p.sp * dt;
      }
    },
  };
}

// =================================================================================================
// THE SCENE
// =================================================================================================

/** What is overhead: false for nothing, true for a roof, 'glass' for one you can see out of. */
const roofOf = (w) => (w?.kind !== 'dome' ? false : w.out ? 'glass' : true);

export function createScene(quality) {
  const R = createRenderer(quality);
  if (!R) return null;

  const rigs = new WeakMap();
  const fx = createParticles();
  const sprites = new Float32Array(2600 * 12);
  let spriteN = 0;
  let last = null;
  let lastReal = performance.now();
  let throwing = { by: null, t: 9 };
  let wasFlight = false;
  const seen = new WeakSet();
  let groundOf = null;
  let partyT = 0;
  let party = [];
  let flashWas = 0;
  let sidelines = null;
  let sideKey = '';
  let trail = [];

  const rigOf = (e) => {
    let r = rigs.get(e);
    if (!r) { r = createRig(((e.id ?? Math.random() * 99) * 0.713) % 9); rigs.set(e, r); }
    return r;
  };

  const sprite = (x, y, z, size, c, a, kind, add, stretch = 1, rot = 0) => {
    if (spriteN >= 2380) return;
    sprites.set([x, y, z, size, c[0], c[1], c[2], a, kind, add, stretch, rot], spriteN++ * 12);
  };

  // --- the people who are always there: three officials and both benches --------------------------
  function dressSidelines(state) {
    const [h, a] = state.matchup;
    const key = `${h}|${a}`;
    if (key === sideKey) return;
    sideKey = key;
    // Who stands there is picked by number, and a club that folded has a negative one.
    const [hn, an] = [Math.abs(h), Math.abs(a)];
    sidelines = { refs: [], bench: [] };
    for (let i = 0; i < 3; i++) {
      sidelines.refs.push({ x: null, y: null, vx: 0, vy: 0, heading: 0, rig: createRig(i * 2.3 + 1), d: dressCivilian({ outfit: 'ref', skin: SKINS[(i * 2 + hn) % 6], hair: HAIRS[i], cap: i ? '#15161a' : '#f1f1ee', pants: '#15161a', parts: ['cap'] }), slot: i });
    }
    for (const side of [0, 1]) {
      const kit = kitFor(side, TEAMS[h], TEAMS[a]);
      const team = side ? a : h;
      const x0 = side ? FIELD.WIDTH + 3.1 : -3.1;
      for (let i = 0; i < 15; i++) {
        const y = 29 + i * 3 + ((i * 7.3) % 1.4);
        const seed = side * 31 + i * 1.91 + hn;
        const coach = i === 7 || i === 3;
        const heading = side ? -Math.PI / 2 : Math.PI / 2;
        const roles = ['WR', 'DL', 'LB', 'G', 'CB', 'S', 'RB'];
        const e = { role: roles[i % 7], num: 10 + ((i * 17 + side * 5 + hn) % 89), name: { first: `s${side}`, last: `b${i}` }, color: kit.jersey, colorDark: kit.dark, colorAccent: kit.number, kit };
        const t = TEAMS[team];
        sidelines.bench.push({
          x: x0 + (side ? 1 : -1) * ((i * 0.37) % 1) * 0.9, y, side, heading: heading + Math.sin(seed) * 0.35, rig: createRig(seed), mesh: coach ? 'civ' : 'player',
          act: ['hips', 'folded', 'ready', 'hips', 'clap'][(i + side) % 5], every: i % 4,
          height: coach ? 1.98 : 1.95 + ((i * 0.13) % 0.2), girth: coach ? 1.02 : e.role === 'DL' || e.role === 'G' ? 1.24 : 1,
          d: coach
            ? dressCivilian({ outfit: 'coach', main: lum(t.color) > 0.8 ? t.dark : t.color, second: t.accent, pants: '#2a2c31', skin: SKINS[(i + side * 3 + an) % 6], hair: HAIRS[(i + side) % 5], cap: t.dark, parts: i === 7 ? ['cap', 'headset'] : ['hair_short', 'headset'] })
            : dressPlayer(e, team),
        });
      }
    }
  }

  /** Whether a body anywhere near this point could be on screen for the current camera. */
  const visible = (cam, x, y) => {
    if (cam.type === 'tv') return true;
    const d = y - cam.y + CAM.BACK;
    if (d < 3 || d > 105) return false;
    return Math.abs(x - cam.x) < (VIEW_W / 2 / CAM.FOCAL) * d + 2.2;
  };

  /** What a body needs to know to stand right: is he holding it, throwing it, reaching, blocking. */
  function contextOf(e, rig, q) {
    const { ball, bv, carrier } = q;
    const holding = carrier === e;
    const c = {
      holding, live: q.live,
      passer: e.role === 'QB' && e.dy < q.losY + 1 && q.live && q.inPlay,
      charge: q.charge || 0,
      thrown: q.throwing.by === e ? q.throwing.t : null,
      look: ball.state === 'dead' ? null : [bv.x, bv.y, bv.z],
      engaged: false, wrap: false, reach: null, foe: null, foeD: 99,
    };
    if (q.live && e.state === 'run') {
      for (const o of q.ents) {
        if (o.team === e.team || o.state !== 'run') continue;
        const d = Math.hypot(o.dx - e.dx, o.dy - e.dy);
        if (d < c.foeD) { c.foeD = d; c.foe = o; }
      }
      if (c.foe && !holding && carrier !== c.foe && c.foeD < 1.95) {
        const ahead = Math.sin(rig.heading ?? 0) * (c.foe.dx - e.dx) + Math.cos(rig.heading ?? 0) * (c.foe.dy - e.dy);
        const line = e.blockedT > 0 || c.foe.blockedT > 0 || e.assignment === 'block' || c.foe.assignment === 'block';
        c.engaged = line && ahead > 0.3;
      }
      if (carrier && carrier.team !== e.team && carrier.role !== undefined) c.wrap = Math.hypot(carrier.dx - e.dx, carrier.dy - e.dy) < 2.3;
      if (q.flying || ball.isKick) {
        const d = Math.hypot(bv.x - e.dx, bv.y - e.dy);
        if (d < (ball.intendedFor === e ? 6 : 2.6) && q.throwing.by !== e) c.reach = { k: 1, p: [bv.x + ball.vx * 0.06, bv.y + ball.vy * 0.06, bv.z] };
      }
    }
    return c;
  }

  // --- tape ------------------------------------------------------------------------------------------
  const vsprites = new Float32Array(240 * 12);

  /** Everybody in a clip at `s` seconds into its replay, as a view with no camera decided yet. */
  function tapeView(state, pb, s, angle, dt) {
    const at = pb.at(s, dt);
    const ball = pb.ball;
    const bv = ballVisual(ball);
    // The bodies move at the speed of the tape, so slow motion is slow all the way through.
    const td = pb.lastT == null || at.t < pb.lastT ? 0 : Math.min(0.08, at.t - pb.lastT);
    const crossed = pb.lastT != null && pb.lastT < pb.clip.mark && at.t >= pb.clip.mark;
    pb.lastT = at.t;
    const flying = ball.state === 'flight' && !ball.isKick;
    pb.throwing ||= { by: null, t: 9 };
    if (flying && !pb.was && ball.thrownBy) pb.throwing = { by: ball.thrownBy, t: 0 };
    pb.was = flying;
    pb.throwing.t += td;
    const carrier = ball.state === 'carried' ? ball.carrier : null;
    const people = [];
    let n = 0;
    let held = null;
    for (const e of pb.cast) {
      const rig = rigOf(e);
      animateBody(rig, e, contextOf(e, rig, { ents: pb.cast, ball, bv, live: true, inPlay: true, losY: pb.clip.losY ?? 0, carrier, flying, throwing: pb.throwing }), td);
      solve(rig, { x: e.dx, y: e.dy, z: e.dz, height: drawHeightOf(e) * 1.115, girth: girthOf(e) * 1.17, head: (e.headScale ?? 1) * 1.17 });
      people.push(personOf(rig, 'player', dressPlayer(e, (pb.clip.matchup || state.matchup)[e.team]), (l) => { l[22 * 4 + 3] = e.onFire ? 1 : 0; }));
      if (carrier === e) held = { p: rig.ball.p, a: rig.ball.a, roll: 0, size: 0.42 };
      vsprites.set([e.dx, e.dy, 0.012, 0.8, 0, 0, 0, 0.42, 10, 0, 1, 0], n++ * 12);
    }
    if (!held && ball.state !== 'dead') {
      const v = [ball.vx, ball.vy, ball.vz];
      held = { p: [bv.x, bv.y, Math.max(0.14, bv.z)], a: Math.hypot(...v) > 1 ? v : [0, 1, 0.1], roll: ball.spin, size: 0.5 };
      vsprites.set([bv.x, bv.y, 0.02, 0.3, 0, 0, 0, 0.4, 10, 0, 1, 0], n++ * 12);
    }
    return {
      cam: pb.camera(angle, s), mood: pb.clip.mood ?? S.mood(state), people, ball: held, sprites: vsprites, spriteCount: n, lines: [pb.clip.losY ?? -99, -99, 0.6, 1],
      weather: pb.clip.mood ? null : state.sky, time: performance.now() / 1000, crowd: 0.35 + (at.t > pb.clip.mark ? 0.5 : 0), venue: true, posts: [1, 1], ice: mutatorOn('iceField'),
      focus: [ball.dx, ball.dy, 0], shadowSpan: 16, crossed, td, bv, ballState: ball,
    };
  }

  /**
   * THE BIG SCREENS. A crew with one rule: never show an empty field. Live pictures while the ball is
   * live, the last play again as soon as it is dead, and the crowd's signs when there is nothing
   * else worth looking at.
   */
  const crew = { mode: '', pb: null, s: 0, angle: 0, t: 0, spot: 0, acc: 0, seen: null };
  function shootVideo(state, people, ball, bv, live, real) {
    const g = state.game;
    crew.t += real;
    crew.acc += real;
    const clip = state.tape?.lastClip;
    const show = state.halftime ? state.tape?.best(5) : null;
    if (live) crew.mode = 'live';
    else if (show?.length) {
      if (crew.mode !== 'show' || crew.s > crew.pb.length) { crew.k = crew.mode === 'show' ? (crew.k + 1) % show.length : 0; crew.mode = 'show'; crew.pb = createPlayback(show[crew.k % show.length]); crew.s = 0; crew.angle = 0; }
    } else if (clip && crew.seen !== clip) { crew.seen = clip; crew.mode = 'replay'; crew.pb = createPlayback(clip); crew.s = 0; crew.angle = 0; }
    else if (crew.mode === 'replay' && crew.s > crew.pb.length) {
      if (crew.angle === 0 && clip.weight >= 4) { crew.angle = 1; crew.s = 0; } else { crew.mode = 'fans'; crew.t = 0; crew.spot++; }
    } else if (crew.mode === 'live' || crew.mode === '' || crew.mode === 'show') { crew.mode = 'fans'; crew.t = 0; crew.spot++; }
    if (crew.mode === 'fans' && crew.t > 3.4) { crew.t = 0; crew.spot++; }

    const tag = { live: 'LIVE', replay: 'REPLAY', show: 'FIRST HALF HIGHLIGHTS', fans: 'FAN CAM' }[crew.mode];
    R.updateCaption(state.matchup, g.score.slice(), tag, crew.mode === 'live');
    if (crew.mode === 'replay' || crew.mode === 'show') crew.s += real;
    if (crew.acc < 1 / 32) return;
    const dt = Math.min(0.1, crew.acc);
    crew.acc = 0;
    let v;
    if (crew.mode === 'live') {
      crew.x = lerp(crew.x ?? bv.x, bv.x, Math.min(1, dt * 5));
      crew.y = Math.abs((crew.y ?? bv.y) - bv.y) > 25 ? bv.y : lerp(crew.y ?? bv.y, bv.y, Math.min(1, dt * 5));
      const side = crew.side = crew.x > 34 ? -1 : crew.x < 20 ? 1 : crew.side || 1;
      const z = clamp(bv.z, 0, 8);
      v = { cam: { type: 'tv', eye: [crew.x + side * 11, crew.y - 7, 4.4], at: [crew.x, crew.y + 0.8, 1 + z * 0.4], fov: 0.36 }, people, ball: crew.ballAt, sprites, spriteCount: Math.min(spriteN, 60), lines: [g.losY, state.firstDownY ?? -99, 0.6, 1], crowd: 0.4 };
    } else if (crew.mode === 'fans') {
      const p = R.signSpots[(crew.spot * 7) % Math.max(1, R.signSpots.length)];
      if (!p) return;
      const push = 4.6 - crew.t * 0.35;
      v = { cam: { type: 'tv', eye: [p.x - p.nx * push, p.y - p.ny * push, p.z + 0.35], at: [p.x, p.y, p.z - 0.25], fov: 0.62 }, people: [], ball: null, sprites: vsprites, spriteCount: 0, lines: [-99, -99, 0, 0], crowd: 0.9 };
    } else v = tapeView(state, crew.pb, crew.s, crew.angle, dt);
    R.frameVideo({ weather: state.sky, mood: S.mood(state), time: performance.now() / 1000, venue: true, posts: [1, 1], ice: mutatorOn('iceField'), ...v });
  }

  let state0 = null;
  let signsFor = '';
  function writeSigns(state) {
    const [h, a] = state.matchup;
    const key = `${h}|${a}|${state.crude || 0}`;
    if (key === signsFor) return;
    signsFor = key;
    const star = (i) => rosterFor(i).players.slice().sort((p, q) => q.overall - p.overall)[0];
    const hs = star(h);
    const as = star(a);
    const fill = (t) => t.replace(/%([HAhaSNRr])/g, (m, k) => ({ H: TEAMS[h].name, A: TEAMS[a].name, h: TEAMS[h].city, a: TEAMS[a].city, S: hs.name.last, N: `#${hs.num}`, R: as.name.last, r: as.name.last }[k])).toUpperCase();
    // A different selection for every fixture, and the same one every time you look up during it.
    let seed = h * 131 + a * 17 + 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const mix = (l) => l.map((t) => [rnd(), t]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
    const rude = state.crude ? mix(ADULT_SIGNS).slice(0, Math.round(42 * saltLead(state.crude))).map((t) => tone(state.crude, t)) : [];
    const list = [...rude, ...mix(SIGNS).slice(0, Math.max(30, 62 - rude.length))];
    R.setSigns(h, a, mix(list).map(fill));
  }

  const personOf = (rig, mesh, d, over) => {
    let look = d.look;
    if (over) { look = d.look.slice(); over(look); }
    return { bones: rig.out, look, mesh, parts: d.parts };
  };

  // -------------------------------------------------------------------------------------------------

  const S = {
    renderer: R,
    fx,
    canvas: R.canvas,
    lost: () => R.gl.isContextLost(),

    /**
     * Pose everybody and draw. `o.cam` overrides the gameplay camera with a TV one; `o.view` tweaks
     * the finished view before it is drawn. Returns the canvas.
     */
    draw(state, o = {}) {
      const now = performance.now();
      const real = Math.min(0.05, (now - lastReal) / 1000);
      lastReal = now;
      const alpha = o.alpha ?? 0;
      const simT = o.time ?? state.time + alpha / 120;
      const dt = last == null ? 0 : clamp(simT - last, 0, 0.08);
      last = simT;

      const [home, away] = state.matchup;
      state0 = state;
      R.setVenue(home, away, roofOf(state.sky));
      fx.ground = state.sky?.kind;
      // A new game is a new field, and a change of hands turns it round.
      if (state.game !== groundOf) { groundOf = state.game; R.tracks.clear(); }
      if (!o.entities) R.tracks.flip = state.game.possession === 1;
      const soft = state.sky?.kind === 'snow' ? 1 : 0.35 + 0.65 * (state.sky?.wet || 0) + 0.35 * (state.sky?.mud || 0);
      const wet = (state.sky?.wet || 0) > 0.3 || state.sky?.kind === 'snow';
      dressSidelines(state);
      writeSigns(state);
      const cam = o.cam || { type: 'game', x: state.cam.x, y: state.cam.y, shakeX: state.cam.shakeX, shakeY: state.cam.shakeY };
      const people = [];
      spriteN = 0;

      const ball = o.ball || state.ball;
      const bv = ballVisual(ball);
      const g = state.game;
      const live = o.live ?? (g.phase === 'live' || g.phase === 'dead' || g.phase === 'score');
      const ents = o.entities || state.entities;
      const showPeople = o.people !== false;

      // Who threw it, and how long ago: the ball knows the first, nothing knows the second.
      const flying = ball.state === 'flight' && !ball.isKick;
      if (flying && !wasFlight && ball.thrownBy) throwing = { by: ball.thrownBy, t: 0 };
      wasFlight = flying;
      throwing.t += dt;

      let ballAt = null;
      const carrier = ball.state === 'carried' && bv.mode === 'normal' ? ball.carrier : null;

      if (showPeople) {
        for (const e of ents) {
          const rig = rigOf(e);
          const seat = state.seats?.find((s) => s.active && s.player === e && s.throwMode);
          const holding = carrier === e;
          const c = contextOf(e, rig, { ents, ball, bv, live, inPlay: g.phase === 'live', losY: g.losY, carrier, flying, throwing, charge: seat ? seat.charge : 0 });
          animateBody(rig, e, c, dt);
          if (!visible(cam, e.dx, e.dy)) continue;
          solve(rig, { x: e.dx, y: e.dy, z: e.dz, height: drawHeightOf(e) * 1.115, girth: girthOf(e) * 1.17, head: (e.headScale ?? 1) * 1.17 });
          people.push(personOf(rig, 'player', dressPlayer(e, state.matchup[e.team]), (l) => {
            l[22 * 4 + 2] = clamp((e.hitFlash || 0) * 2, 0, 0.17);
            l[22 * 4 + 3] = e.onFire ? 1 : 0;
          }));
          if (holding) ballAt = { p: rig.ball.p, a: rig.ball.a, roll: 0, size: 0.42 };

          // Shadow blob, for contact; the real shadow comes from the light.
          const lift = clamp(1 - e.dz / 3.5, 0.2, 1);
          sprite(e.dx, e.dy, 0.012, 0.62 * lift + 0.2, [0, 0, 0], 0.42 * lift, 10, 0);
          if (e.onFire) {
            fx.fire(e, dt);
            sprite(e.dx, e.dy, 0.02, 2.3 + Math.sin(simT * 17) * 0.15, [1.6, 0.6, 0.12], 0.5, 13, 1);
          }
          if (dt > 0 && !o.entities && e.dz < 0.12) {
            const v = Math.hypot(e.vx, e.vy);
            const step = Math.floor(rig.phase * 2);
            if (e.state === 'down') {
              // Plowing along on his face.
              if (v > 0.6) R.tracks.press(e.dx, e.dy, 0.34, 0.5, e.vx, e.vy, Math.min(0.5, dt * 14 * soft));
              if (v > 2.5 && wet && Math.random() < dt * 34) fx.splash(e.dx, e.dy, 2, 0.8, e.vx, e.vy);
              if (!rig.lay) { rig.lay = true; R.tracks.press(e.dx, e.dy, 0.4, 0.8, e.vx || 0.1, e.vy || 1, 0.4 * soft); if (wet) fx.splash(e.dx, e.dy, 12, 1.25, e.vx, e.vy); }
            } else {
              rig.lay = false;
              if (v > 0.8 && step !== rig.trod) {
                rig.trod = step;
                const side = (step % 2 ? 1 : -1) * 0.13;
                R.tracks.press(e.dx + (e.vy / v) * side, e.dy - (e.vx / v) * side, 0.075, 0.17, e.vx, e.vy, (0.3 + 0.03 * v) * soft);
                if (v > 4.5 && wet && visible(cam, e.dx, e.dy)) fx.splash(e.dx, e.dy, 3, 0.6, e.vx, e.vy);
              }
            }
          }
          if (live) {
            // Feet landing at a sprint kick the turf up behind them.
            const half = Math.floor(rig.phase * 2);
            if (half !== rig.half) {
              rig.half = half;
              const v = Math.hypot(e.vx, e.vy);
              if (v > 7 && e.dz < 0.1 && e.state === 'run') fx.divot(e.dx - (e.vx / v) * 0.3, e.dy - (e.vy / v) * 0.3, e.turboActive ? 4 : 1, e.turboActive ? 0.62 : 0.4);
            }
            // And a body landing leaves a mark.
            if (e.state === 'down' && rig.air > 0.25 && e.dz <= 0.05) {
              const k = clamp((e.lastHitForce || 10) / 26, 0.4, 1.8);
              fx.dust(e.dx, e.dy, Math.round(5 * k), k);
              fx.divot(e.dx, e.dy, Math.round(9 * k), 0.7 * k);
            }
            rig.air = e.dz;
            if (e.turboActive && e.speed > 9 && Math.random() < dt * 40) {
              const v = Math.hypot(e.vx, e.vy) || 1;
              fx.add({ k: 3, x: e.dx + (Math.random() - 0.5) * 0.7, y: e.dy + (Math.random() - 0.5) * 0.4, z: 0.3 + Math.random() * 1.5, vx: e.vx * 0.1, vy: e.vy * 0.1, vz: 0, g: 0, d: 0, t: 0, life: 0.2, size: 0.016, stretch: 26, along: 1, dirx: e.vx / v, diry: e.vy / v, c: [0.75, 0.85, 1], a: 0.34, add: 1, rot: 0, sp: 0 });
            }
          }
        }

        // A ring under everybody a person is driving.
        if (!o.cam) for (const s of state.seats || []) {
          const e = s.active && s.player;
          if (e && g.phase !== 'final') sprite(e.dx, e.dy, 0.03, 0.98, s.slot ? [0.2, 0.75, 1.5] : [1.5, 1.05, 0.12], 0.85, 12, 1);
        }
      }

      if (o.extras !== false) addExtras(state, cam, people, dt, live, ball, bv);

      // --- the ball --------------------------------------------------------------------------------
      if (ball.state !== 'dead' && !ballAt && showPeople) {
        const up = ball.kickPose === 'tee';
        const kicked = ball.kickPose === 'flight' || ball.isKick;
        const v = [ball.vx, ball.vy, ball.vz];
        const L = Math.hypot(...v);
        let a = [0, 1, 0];
        let roll = 0;
        let size = 0.5;
        if (bv.mode === 'spotted') a = [0, 1, 0.05];
        else if (up) a = [0, 0.12, 1];
        else if (bv.mode === 'toss') { a = [Math.sin(simT * 20), 0.4, Math.cos(simT * 20)]; }
        else if (kicked) { const q = ball.spin * 0.55; a = [0.1, Math.cos(q), Math.sin(q)]; size = 0.56; }
        else if (ball.state === 'flight' && L > 1) { a = v; roll = ball.spin; size = 0.56; }
        else { const q = ball.spin * 0.5; a = [Math.sin(q * 0.7), Math.cos(q), Math.sin(q)]; size = 0.54; }
        ballAt = { p: [bv.x, bv.y, bv.mode === 'spotted' ? 0.14 : up ? Math.max(0.26, bv.z) : Math.max(0.14, bv.z)], a, roll, size };
        sprite(bv.x, bv.y, 0.02, 0.26 + bv.z * 0.02, [0, 0, 0], clamp(0.5 - bv.z * 0.03, 0.16, 0.5), 10, 0);
        if (ball.state === 'flight' && dt > 0) {
          trail.push({ x: bv.x, y: bv.y, z: bv.z, t: simT });
        }
        if ((flying || ball.isKick) && !o.cam && ball.vz !== undefined) {
          // Where it is coming down. Everybody watching a pass wants to know that.
          const spot = landingSpot(ball);
          if (spot && Number.isFinite(spot.x)) sprite(spot.x, spot.y, 0.03, (ball.isKick ? 1.5 : 0.85) + Math.sin(simT * 12) * 0.08, [1.3, 1.2, 0.5], 0.5, 11, 1);
        }
      }
      trail = trail.filter((q) => simT - q.t < 0.24 && simT >= q.t);
      for (const q of trail) sprite(q.x, q.y, q.z, 0.14, [1, 0.92, 0.7], 0.3 * (1 - (simT - q.t) / 0.24), 0, 1);

      // --- things that just happened ---------------------------------------------------------------
      for (const b of state.bursts || []) {
        if (seen.has(b)) continue;
        seen.add(b);
        fx.impact(b.x, b.y, 1.1, b.force ?? 1);
      }
      if ((state.crowdFlash || 0) > flashWas + 0.9 && state.crowdFlash > 2.2) {
        partyT = 2.6;
        // It is the home side's building, and the home side's confetti.
        const t = TEAMS[state.matchup[0]];
        party = [t.color, t.accent, '#f4f4f0'].map(rgb01);
      }
      flashWas = state.crowdFlash || 0;
      if (partyT > 0) { partyT -= dt; fx.confetti({ x: state.cam.x, y: state.cam.y }, party, dt); }

      // On a cold day you can see them breathe.
      if (state.sky && state.sky.temp <= 38 && showPeople && dt > 0) {
        for (const e of ents) if (Math.random() < dt * 0.55) fx.breath(e.dx, e.dy, e.dz + 1.66, e.viewHeading ?? e.facing ?? 0, e.vx, e.vy);
      }

      if (dt > 0) blowing(state.sky, cam, simT, dt);
      R.tracks.step(dt, state.sky?.kind === 'snow' ? 0.35 * state.sky.amount : 0);
      fx.step(dt);
      emit(cam);

      // --- lines on the grass ----------------------------------------------------------------------
      const show = ['presnap', 'live', 'dead', 'playcall'].includes(g.phase) && !g.isKickoff && !o.cam;
      const fd = state.firstDownY != null && state.firstDownY < 100 ? state.firstDownY : -99;
      const lines = [show ? g.losY : -99, show ? fd : -99, g.phase === 'presnap' ? 1 : 0.6, 1];

      if (o.board !== false) {
        const q = ['', '1ST', '2ND', '3RD', '4TH'][g.quarter] || 'OT';
        const clock = `${Math.floor(Math.max(0, g.clock) / 60)}:${String(Math.floor(Math.max(0, g.clock) % 60)).padStart(2, '0')}`;
        const cry = state.crowd?.board;
        const flash = !!cry;
        R.updateBoard([home, away], g.score.slice(), flash ? cry[0] : g.phase === 'final' ? 'FINAL' : g.phase === 'halftime' ? 'HALF' : g.ot ? 'OVERTIME' : `${q}  ${clock}`, flash ? cry[1] : `${['', '1ST', '2ND', '3RD', '4TH'][g.down] || ''} DOWN`);
      }

      const ghost = (y) => {
        const d = y - state.cam.y + CAM.BACK;
        // Right in front of the lens it is a yellow bar down the middle of the picture. Gone by then.
        return clamp((d - STADIUM.POST_GONE) / (STADIUM.POST_FADE_FAR - STADIUM.POST_GONE), 0, 1);
      };
      const view = {
        weather: state.sky, cam, mood: o.mood || S.mood(state), people, ball: ballAt, sprites, spriteCount: spriteN, lines, time: o.crowdTime ?? now / 1000,
        awayCrowd: clamp(0.12 + (state.crowd?.awayUp || 0) * 0.55, 0, 1.15),
        crowd: clamp((state.crowd ? state.crowd.level * 0.6 : (state.hype || 0) * 0.42) + clamp((state.crowdFlash || 0) / 2, 0, 1) * 0.75, 0, 1.15), venue: true,
        posts: cam.type === 'tv' ? [1, 1] : [ghost(FIELD.Y_MAX), ghost(FIELD.Y_MIN)], ice: mutatorOn('iceField'),
        focus: o.focus,
      };
      if (R.quality === 'high' && o.video !== false) {
        crew.ballAt = ballAt;
        shootVideo(state, people, ball, bv, ['live', 'dead', 'score', 'pat', 'kickoff'].includes(g.phase) && showPeople, real);
      }
      if (o.view) o.view(view, real);
      R.frame(view);
      return R.canvas;
    },

    /** A replay, full screen. `angle` picks the camera; returns the canvas. */
    drawReplay(state, pb, s, angle, dt) {
      // Film from somebody else's game is shot in somebody else's stadium.
      const there = pb.clip.matchup;
      if (there) state = { ...state, matchup: there };
      if (there && pb.clip.board) R.updateBoard(there, pb.clip.board.score, pb.clip.board.label, 'TOUCHDOWN');
      R.setVenue(...state.matchup, roofOf(state.sky));
      dressSidelines(state);
      writeSigns(state);
      const v = tapeView(state, pb, s, angle, dt);
      const g = { ...state.game, losY: pb.clip.losY ?? 20, phase: 'live', possession: pb.clip.possession ?? 0 };
      spriteN = 0;
      for (let i = 0; i < v.spriteCount; i++) sprites.set(v.sprites.subarray(i * 12, i * 12 + 12), spriteN++ * 12);
      addExtras({ ...state, game: g, crowdFlash: 0 }, v.cam, v.people, v.td, true, v.ballState, v.bv);
      if (v.crossed && ['hit', 'latehit', 'sack', 'fumble'].includes(pb.clip.kind)) fx.impact(v.bv.x, v.bv.y, 1.1, clamp((pb.clip.info?.force || 24) / 34, 0.5, 1.6));
      fx.step(v.td);
      emit(v.cam);
      R.frame({ ...v, sprites, spriteCount: spriteN });
      last = null;
      return R.canvas;
    },

    /** What time of day this one is played at. Fixed per matchup, so a game never changes light. */
    mood(state) {
      if (state.venueMood) return state.venueMood;
      if (state.day) return state.day.at;
      const [h, a] = state.matchup;
      return ['night', 'day', 'night', 'dusk', 'day', 'night'][(h * 7 + a * 3) % 6];
    },

    personOf,
    clearFx() { fx.list.length = 0; trail = []; partyT = 0; },
    rigOf,
  };

  function addExtras(state, cam, people, dt, live, ball, bv) {
    const g = state.game;
    const td = g.phase === 'score' && g.lastResult === 'touchdown';
    // Officials: one deep behind the offense, one on the sideline at the ball, one downfield. They
    // drift after the play and stay out of its way.
    const by = clamp(live ? bv.y : g.losY, -6, 106);
    const spots = [[clamp(g.ballX + 9, 6, 47), g.losY - 7.5], [-1, by], [clamp(g.ballX - 7, 8, 45), Math.max(g.losY + 19, by + 9)]];
    for (const r of sidelines.refs) {
      const [tx, ty] = spots[r.slot];
      if (r.x == null || Math.hypot(tx - r.x, ty - r.y) > 30) { r.x = tx; r.y = ty; }
      const d = Math.hypot(tx - r.x, ty - r.y);
      const sp = d < 0.7 ? 0 : Math.min(8, d * 1.6);
      r.vx = lerp(r.vx, d ? ((tx - r.x) / d) * sp : 0, Math.min(1, dt * 5));
      r.vy = lerp(r.vy, d ? ((ty - r.y) / d) * sp : 0, Math.min(1, dt * 5));
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      const v = Math.hypot(r.vx, r.vy);
      const want = v > 1.2 ? Math.atan2(r.vx, r.vy) : Math.atan2(bv.x - r.x, bv.y - r.y);
      r.heading += Math.atan2(Math.sin(want - r.heading), Math.cos(want - r.heading)) * Math.min(1, dt * 6);
      if (!visible(cam, r.x, r.y)) continue;
      if (v > 1.2) {
        animateBody(r.rig, { id: r.slot, dx: r.x, dy: r.y, dz: 0, vx: r.vx, vy: r.vy, state: 'run', facing: r.heading, viewHeading: r.heading, speed: v, role: 'REF' }, { live: true }, dt);
      } else {
        r.rig.x = r.x;
        r.rig.y = r.y;
        animateCivilian(r.rig, td ? 'arms' : 'ready', dt, { heading: r.heading });
      }
      solve(r.rig, { x: r.x, y: r.y, z: 0, height: 1.96, girth: 1.02, head: 1 });
      people.push(personOf(r.rig, 'civ', r.d));
      sprite(r.x, r.y, 0.012, 0.75, [0, 0, 0], 0.36, 10, 0);
    }
    const loud = [(state.crowdFlash || 0) > 0.7, (state.crowd?.awayUp || 0) > 0.7];
    for (const b of sidelines.bench) {
      if (!visible(cam, b.x, b.y)) continue;
      const near = cam.type === 'tv' || Math.abs(b.y - cam.y) < 40;
      if (!near && b.mesh === 'player' && R.quality === 'low') continue;
      const turn = clamp(Math.atan2(bv.x - b.x, bv.y - b.y) - b.heading, -1, 1);
      animateCivilian(b.rig, loud[b.side] ? 'cheer' : b.act, dt, { heading: b.heading, look: -turn * 0.8 });
      solve(b.rig, { x: b.x, y: b.y, z: 0, height: b.height, girth: b.girth, head: 1 });
      people.push(personOf(b.rig, b.mesh, b.d));
      sprite(b.x, b.y, 0.012, 0.75, [0, 0, 0], 0.36, 10, 0);
    }
  }

  /** Everything in the air that is not a drop or a flake: splashes, banks of mist, and litter. */
  function blowing(w, cam, t, dt) {
    if (!w || w.kind === 'dome' || cam.type === 'tv' || w.drift === undefined) return;
    const rain = w.kind === 'rain';
    if (rain) {
      for (let i = Math.round(110 * w.amount); i > 0; i--) {
        const y = cam.y - 13 + 38 * Math.random() ** 1.6;
        const x = cam.x + (Math.random() - 0.5) * 42;
        if (i % 3) sprite(x, y, 0.03, 0.05 + 0.13 * Math.random(), [0.75, 0.82, 0.92], 0.5, 11, 0);
        else sprite(x, y, 0.09, 0.035, [0.85, 0.9, 1], 0.6, 0, 0, 2.6);
      }
    }
    const thick = w.kind === 'fog' ? 0.1 + 0.1 * w.amount : rain ? 0.055 * w.amount * w.amount : w.kind === 'snow' ? (0.05 + 0.13 * w.gust) * w.amount : 0;
    if (thick > 0.01) {
      // Banks of it, sliding past. Never in the last few yards in front of the lens.
      for (let i = 0; i < 16; i++) {
        const x = ((((i * 23.7 - w.drift * (1.2 + (i % 3) * 0.5)) % 90) + 90) % 90) - 45 + FIELD.WIDTH / 2;
        const y = cam.y + 8 + ((i * 17.3) % 62);
        const c = w.kind === 'fog' ? [0.62, 0.66, 0.7] : rain ? [0.5, 0.56, 0.64] : [0.88, 0.91, 0.96];
        const k = 1 - 0.45 * nightness(S.mood(state0));
        sprite(x, y, 1.6 + (i % 4) * 0.8, 7 + (i % 5) * 1.6, c.map((q) => q * k), thick * (0.6 + 0.4 * Math.sin(i * 2.1 + t * 0.2)), 1, 0, 0.42, 0);
      }
    }
    // Hot dog wrappers, leaves, somebody's ticket.
    if (w.gust > 0.35 && Math.random() < dt * 5 * w.gust) {
      const c = [[0.92, 0.9, 0.84], [0.55, 0.3, 0.1], [0.62, 0.42, 0.12], [0.85, 0.85, 0.88]][Math.floor(Math.random() * 4)];
      fx.add({ k: 2, x: cam.x + 26, y: cam.y + Math.random() * 34, z: 0.3 + Math.random() * 3, vx: -w.blow * (2 + Math.random() * 2), vy: (Math.random() - 0.5) * 2, vz: 0.6 + Math.random(), g: 0.9, d: 0, t: 0, life: 6, size: 0.07 + Math.random() * 0.05, stretch: 1.4, c, a: 1, add: 0, rot: Math.random() * 6, sp: 6, flutter: 2 + Math.random() * 3 });
    }
  }

  /** Turn the particles into sprites. Streaks point the way they are going, as the camera sees it. */
  function emit(cam) {
    for (const p of fx.list) {
      const k = p.t / p.life;
      const a = p.a * (p.k === 2 && !p.add ? clamp((1 - k) * 5, 0, 1) : 1 - k);
      const size = Math.max(0.005, p.size * (1 + (p.grow || 0) * k));
      let rot = p.rot;
      if (p.along) {
        const vx = p.dirx ?? p.vx;
        const vy = p.diry ?? p.vy;
        // On a camera looking downfield, depth motion reads as vertical.
        rot = cam.type === 'tv' ? Math.atan2(-vx, p.vz || 0.001) : Math.atan2(-vx, (p.vz || 0) + vy * 0.35);
      }
      const st = p.flutter ? (p.stretch || 1) * Math.abs(Math.cos(p.t * p.flutter * 3)) + 0.12 : p.stretch || 1;
      sprite(p.x, p.y, p.z, size, p.c, a, p.k, p.add, st, rot);
    }
  }

  return S;
}

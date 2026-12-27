import { drawMark } from '../gl/paint.js';
import { VIEW_W, VIEW_H, BODY, HIT, FIRE, CELEB, SPRITE, BALL } from '../tuning.js';
import { drawHeightOf, girthOf } from '../data/bodies.js';
import { clamp, angleDiff } from './mathx.js';

/**
 * Canvas primitives and the programmatic player sprite. Both renderers share the team marks.
 *
 * All world positions arrive here already projected; this file never touches world coordinates
 * except through camera.project().
 */

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, rr);
  else {
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
}

/** Body proportions as a fraction of BODY.HEIGHT, measured from the feet up. */
const P = {
  headR: 0.15,
  headY: 0.87,
  shoulderW: 0.58,
  shoulderY0: 0.56,
  shoulderY1: 0.76,
  torsoW: 0.36,
  torsoY0: 0.28,
  torsoY1: 0.60,
  legW: 0.13,
  legY: 0.30,
};

/**
 * Ground shadow. Drawn separately from the body so a player in the air keeps a shadow pinned to
 * the turf underneath them — that shadow is the only depth cue for airborne bodies.
 */
export function drawShadow(ctx, cam, e) {
  const g = cam.project(e.dx, e.dy, 0);
  if (!g.visible) return;
  const lift = clamp(1 - e.dz / 3.5, 0.25, 1);
  const rw = HIT.RADIUS * g.s * 1.05 * lift;
  const rh = rw * 0.34;
  ctx.save();
  ctx.globalAlpha = 0.54 * lift;
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, rw * 1.45);
  shade.addColorStop(0, '#02091a');
  shade.addColorStop(0.5, '#02091acc');
  shade.addColorStop(1, '#02091a00');
  ctx.fillStyle = shade;
  ctx.translate(g.sx, g.sy);
  ctx.scale(1, rh / rw);
  ctx.beginPath();
  ctx.arc(0, 0, rw * 1.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Fading afterimages behind a player on turbo. */
export function drawTrail(ctx, cam, e) {
  if (!e.trail || e.trail.length === 0) return;
  ctx.save();
  for (let i = 0; i < e.trail.length; i++) {
    const t = e.trail[i];
    const p = cam.project(t.x, t.y, t.z);
    if (!p.visible) continue;
    const h = drawHeightOf(e) * p.s;
    // Low per-ghost alpha on purpose: close to the camera the ghosts are large and overlap, and
    // stacked alpha accumulates into a solid blob that reads as a rendering bug, not as speed.
    const a = (t.life / 0.2) * 0.16;
    if (a <= 0) continue;
    ctx.globalAlpha = a;
    ctx.fillStyle = e.onFireColor || e.color;
    roundRect(ctx, p.sx - P.torsoW * h * 0.5, p.sy - h * P.torsoY1, P.torsoW * h, h * (P.torsoY1 - P.legY), h * 0.06);
    ctx.fill();
  }
  ctx.restore();
}


// =============================================================================================
// COLOUR. The sprite asks for the same few dozen shades every frame, so every derived colour is
// cached by its inputs — string building per body per frame is the one thing that would show up.
// =============================================================================================

const rgbCache = new Map();
function rgb(hex) {
  let c = rgbCache.get(hex);
  if (c) return c;
  let s = String(hex).replace('#', '');
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  const n = parseInt(s, 16) || 0;
  c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  rgbCache.set(hex, c);
  return c;
}

const mixCache = new Map();
/** `hex` moved toward `to` by `t`. Both must be hex — the result is an rgb() string. */
function mix(hex, to, t) {
  const key = `${hex}${to}${t}`;
  let out = mixCache.get(key);
  if (out) return out;
  const a = rgb(hex);
  const b = rgb(to);
  out = `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;
  mixCache.set(key, out);
  return out;
}
const lighten = (hex, t) => mix(hex, '#ffffff', t);
const darken = (hex, t) => mix(hex, '#000000', t);
function luminance(hex) {
  const [r, g, b] = rgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

// =============================================================================================
// THE UNIFORM. Derived from the three colours every entity already carries, so it needs no
// plumbing and works for any body the game draws, rostered or not.
// =============================================================================================

/** Hue in degrees and saturation 0..1. */
function hueSat(hex) {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const d = mx - mn;
  let hue = 0;
  if (d > 0) {
    if (mx === r) hue = ((g - b) / d) % 6;
    else if (mx === g) hue = (b - r) / d + 2;
    else hue = (r - g) / d + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }
  return { hue, sat: mx === 0 ? 0 : d / mx };
}

/**
 * Pants. Real football pants are white, silver, cream or gold, and the accent colour gives us one
 * of those for most of the league — it is the number colour, so it contrasts with the jersey by
 * construction. But a lime, coral, orange or blue accent made literal neon pants, so those teams
 * get white pants and keep their accent for the stripe and trim, where a loud colour belongs.
 */
function pantsFor(accent) {
  const { hue, sat } = hueSat(accent);
  if (sat < 0.3) return accent;                          // white, silver, cream
  if (hue >= 34 && hue <= 52 && luminance(accent) > 0.5) return accent; // gold
  return '#e9e8e3';
}

const uniformCache = new Map();
export function uniformFor(e) {
  // A KIT (home colours or road whites, set in paint) names the helmet, stripe, socks and pants
  // outright; a body without one derives everything from its three colours.
  const kit = e.kit || null;
  const key = `${e.color}|${e.colorDark}|${e.colorAccent}|${kit?.id || ''}`;
  let u = uniformCache.get(key);
  if (u) return u;
  if (kit) {
    u = {
      helmet: kit.helmet,
      stripe: kit.stripe,
      mask: luminance(kit.helmet) > 0.5 ? '#2b2c31' : '#cfd2d8',
      pants: kit.pants || pantsFor(kit.stripe),
      // On road pants in the team colour the stripe goes white; otherwise the jersey colour, or
      // the accent if that would vanish on the pants.
      pantsStripe: kit.pants ? '#f1f1ec' : luminance(kit.jersey) > 0.75 ? kit.stripe : kit.jersey,
      socks: kit.socks,
      sockBand: kit.stripe,
      numberEdge: kit.dark,
      sleeveBand: kit.jersey === kit.helmet ? kit.stripe : kit.helmet,
    };
    uniformCache.set(key, u);
    return u;
  }
  const jersey = e.color;
  const dark = e.colorDark;
  const accent = e.colorAccent;
  // THE HELMET IS THE TEAM COLOUR. Every one of the teams' "dark" measures between 0.04 and
  // 0.19 luminance — near-black, all of them — so a helmet taken from it put the entire league in
  // the same black shell, and from behind, which is how the camera sees half the field, the helmet
  // is the biggest patch of team identity there is.
  const helmet = jersey;
  u = {
    helmet,
    stripe: accent,
    // A facemask has to contrast with its shell or it vanishes.
    mask: luminance(helmet) > 0.5 ? '#2b2c31' : '#cfd2d8',
    pants: pantsFor(accent),
    // The stripe takes the loud accent where the pants went neutral to avoid it, and the jersey
    // colour otherwise — unless the jersey is itself near-white and would vanish on the pants.
    pantsStripe: pantsFor(accent) !== accent || luminance(jersey) > 0.75 ? accent : jersey,
    socks: jersey,
    sockBand: accent,
    numberEdge: dark,
    sleeveBand: accent,
  };
  uniformCache.set(key, u);
  return u;
}

// =============================================================================================
// THE PLAYER HIMSELF. Fourteen men on a side should look like fourteen men, not one man
// photocopied. Everything here is derived from WHO he is, so a player looks the same in every
// game and the same after a reload, and nothing has to be saved.
// =============================================================================================

// A natural range of skin tones, light to deep. Weighted toward the deeper end, as a football
// roster is. Generated people — nobody here is anybody.
const SKIN = ['#f2cdb0', '#e3b28c', '#cf9a72', '#b67d57', '#9b6443', '#7f4e33', '#643b26', '#4b2c1c'];
const SKIN_W = [1, 1.1, 1.1, 1.3, 1.7, 2, 1.8, 1.3];

const HAIR = ['#141010', '#2a1c12', '#4a3020', '#7a5530', '#b08848', '#8a3a1e'];
const HAIR_W = [3, 2.5, 1.6, 0.9, 0.6, 0.4];

const LINE_ROLES = new Set(['C', 'G', 'DL']);
const BIG_SKILL = new Set(['LB', 'RB', 'TE', 'FB']);

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function weighted(r, w) {
  const total = w.reduce((a, b) => a + b, 0);
  let x = r * total;
  for (let i = 0; i < w.length; i++) {
    x -= w[i];
    if (x < 0) return i;
  }
  return w.length - 1;
}

const lookCache = new Map();
export function lookFor(e) {
  const n = e.name;
  const who = n ? `${n.first || ''} ${n.last || ''}#${e.num}` : `id${e.id}`;
  const key = `${who}|${e.role}`;
  let look = lookCache.get(key);
  if (look) return look;

  // A tiny deterministic stream off the name, so every choice is independent but repeatable.
  let s = hashStr(key) || 1;
  const r = () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return (s >>> 0) / 4294967296;
  };

  const line = LINE_ROLES.has(e.role);
  const big = BIG_SKILL.has(e.role);
  const skin = SKIN[weighted(r(), SKIN_W)];

  // Gloves: linemen mostly wear dark, the skill positions mostly white.
  const g = r();
  const glove = line ? (g < 0.7 ? 'dark' : 'white') : g < 0.55 ? 'white' : g < 0.8 ? 'team' : 'dark';
  // Arm sleeves cover the forearm — one of the most common looks in the modern game.
  const sl = r();
  const sleeve = sl < (line ? 0.22 : 0.38) ? (r() < 0.6 ? 'dark' : 'white') : null;
  // Visors.
  const v = r();
  const visor = v < 0.22 ? 'tint' : v < 0.4 ? 'clear' : null;
  // The facemask follows the position, as it does in life: linemen wear a full cage, the big
  // skill men a robot mask, the quarterback and the receivers something open they can see out of.
  // A kicker wears the single bar, as kickers do.
  const mask = e.role === 'K' ? 'single' : line ? 'cage' : big ? 'robot' : 'open';
  const cleat = r() < 0.4 ? 'white' : 'black';
  const towel = !line && r() < 0.32;
  const towelSide = r() < 0.5 ? -1 : 1;
  // Hair out the back of the helmet. The camera sees half the field from BEHIND, where there is
  // no face to tell anybody apart — this is what does it there. Independent of everything else.
  const hr = r();
  const hair = hr < 0.3
    ? { color: HAIR[weighted(r(), HAIR_W)], len: 0.08 + r() * 0.1, n: 4 + Math.floor(r() * 3) }
    : null;

  look = { skin, glove, sleeve, visor, mask, cleat, towel, towelSide, hair };
  lookCache.set(key, look);
  return look;
}

// =============================================================================================
// FACING, AS DRAWN.
//
// The camera always sits behind the offense, so `cos(heading)` says whether we see a man's back
// (+1) or his face (-1), and `sin(heading)` how far round he has turned to the side. The old
// sprite ignored this entirely — every body was the same flat front-and-back at once, with a
// facemask stuck on the side as a direction hint.
//
// The drawn heading is a COSMETIC copy of `e.facing`. Physics turns a body with `facing`, and
// every defender is reset to face downfield at the snap; making him LOOK at the offense by
// changing that would also make him slower to drop into coverage. So the sprite keeps its own.
// =============================================================================================

export function updateViewFx(e, dt) {
  const target = e.speed > SPRITE.TURN_SPEED || e.restFacing == null ? e.facing : e.restFacing;
  if (e.viewHeading == null) e.viewHeading = target;
  e.viewHeading += angleDiff(e.viewHeading, target) * Math.min(1, dt * SPRITE.TURN_RATE);

  // Into a stance once set, straight out of it at the snap. A job can ask for a deeper one than the
  // position's usual — the holder on a kick kneels all the way down.
  const want = e.isSet && e.state === 'run' ? (e.stanceOverride ?? SPRITE.STANCE[e.role] ?? 0) : 0;
  if (e.kickPoseT > 0) e.kickPoseT = Math.max(0, e.kickPoseT - dt);
  const c = e.crouch || 0;
  const step = dt * SPRITE.CROUCH_RATE;
  e.crouch = c < want ? Math.min(want, c + step) : Math.max(want, c - step);
}

// =============================================================================================
// Drawing primitives the sprite is built from.
// =============================================================================================

/** A limb: a thick round-capped stroke. Looks like an arm; costs one call. */
function limb(ctx, a, b, w, color) {
  ctx.lineWidth = w;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

/** A short band across a limb, `t` of the way from `a` to `b` — sleeve stripes, sock tops. */
function band(ctx, a, b, t, w, len, color) {
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d;
  const ny = dx / d;
  ctx.lineWidth = w;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - nx * len * 0.5, y - ny * len * 0.5);
  ctx.lineTo(x + nx * len * 0.5, y + ny * len * 0.5);
  ctx.stroke();
}

/** The jersey: a V from the waist out to the shoulder pads, the pads domed over the top. */
function torsoPath(ctx, T) {
  const { tw, cw, pw, waistY, chestY, shY } = T;
  const padY = chestY - (chestY - shY) * 0.42;
  ctx.beginPath();
  ctx.moveTo(-tw / 2, waistY);
  ctx.lineTo(-cw / 2, chestY);
  ctx.quadraticCurveTo(-pw / 2, chestY - (chestY - shY) * 0.08, -pw / 2, padY);
  ctx.quadraticCurveTo(-pw / 2, shY, -pw * 0.2, shY);
  ctx.lineTo(pw * 0.2, shY);
  ctx.quadraticCurveTo(pw / 2, shY, pw / 2, padY);
  ctx.quadraticCurveTo(pw / 2, chestY - (chestY - shY) * 0.08, cw / 2, chestY);
  ctx.lineTo(tw / 2, waistY);
  ctx.closePath();
}

const OUTLINE = 'rgba(8,8,12,0.92)';

/**
 * THE PLAYER SPRITE.
 *
 * Built like a person rather than a stack of boxes: legs in pants, socks and cleats; a V-shaped
 * jersey under domed shoulder pads; two arms that pump when he runs; and a glossy helmet with a
 * stripe and a real facemask. He is drawn from the BACK, the FRONT or the SIDE depending on which
 * way he is facing — see `updateViewFx` — and a spin genuinely turns him round.
 *
 * TWO PASSES. Every piece is first stroked fat in black, then everything is filled in colour on
 * top. That leaves one clean outline round the whole silhouette instead of a seam between every
 * part, which is most of the difference between a figure and a pile of rectangles. Parts that sit
 * IN FRONT of the body — an arm across the chest — get a thin line of their own in the second pass.
 *
 * Detail falls away with distance (SPRITE.DETAIL_PX). At 40 yards a man is 40px tall and the
 * silhouette is all anybody reads, so far bodies skip the shading and trim and stay cheap.
 */
export function drawPlayer(ctx, cam, e, holding = false, teamIdx = null) {
  const p = cam.project(e.dx, e.dy, e.dz);
  if (!p.visible) return;

  const h = drawHeightOf(e) * p.s;
  if (h < 4) return;

  const u = uniformFor(e);
  const look = lookFor(e);
  const fine = h >= SPRITE.DETAIL_PX;
  const ol = Math.max(1.1, h * 0.03);

  // --- which side of him we can see ---------------------------------------------------------
  const spinning = e.state === 'spin';
  const heading = (e.viewHeading ?? e.facing)
    + (spinning ? e.spinPhase * (e.spinDir >= 0 ? 1 : -1) : 0);
  const back = Math.cos(heading);        // +1 his back to us, -1 facing us
  const side = Math.sin(heading);        // + facing screen-right
  const dir = side >= 0 ? 1 : -1;
  const open = Math.abs(back);           // 1 square-on, 0 in profile
  const prof = 1 - open;
  const widthK = 0.62 + 0.38 * open;     // a body is narrower seen from the side

  // Running lean, plus the flat-on-the-turf rotation when downed — unchanged from the old sprite.
  const scr = e.vx >= 0 ? 1 : -1;
  const lean = clamp(e.speed / 18, 0, 1) * 0.22 * scr;
  let flat = 0;
  if (e.state === 'down') flat = clamp(e.stateT / 0.18, 0, 1) * (Math.PI / 2) * (e.tumbleDir || 1);
  else if (e.state === 'getup') flat = clamp(1 - e.stateT / HIT.GETUP_TIME, 0, 1) * (Math.PI / 2) * (e.tumbleDir || 1);

  ctx.save();
  ctx.translate(p.sx, p.sy);

  // Spin: a scuff arc on the turf, drawn before the rotation so it stays flat on the ground.
  if (spinning) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#e9f2ff';
    ctx.lineWidth = Math.max(2, h * 0.045);
    ctx.beginPath();
    ctx.ellipse(0, 0, h * 0.5, h * 0.17, 0, e.spinPhase, e.spinPhase + 2.4);
    ctx.stroke();
    ctx.restore();
  }

  ctx.rotate(lean + flat);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // A burning player's jersey glows; a hit one flashes white. Both unmistakable at any distance.
  const jersey = e.hitFlash > 0 ? '#ffffff' : e.onFire ? '#ff8a2b' : e.color;

  // --- the skeleton ---------------------------------------------------------------------------
  // WIDTH comes from weight (girth), height from the body. The head is deliberately NOT girthed:
  // a 330-pound man does not have a 30% larger skull.
  const g = girthOf(e) * 1.16;
  const run = clamp(e.speed / 12, 0, 1);
  const cyc = Math.sin(e.animT * Math.PI * 2);
  const bob = Math.abs(cyc) * run * h * 0.025;
  const cr = e.crouch || 0;
  const diving = e.state === 'dive';
  const celebrating = e.celebrateT > 0 && h > 20;

  const T = {
    tw: h * 0.3 * g * widthK,
    cw: h * 0.44 * g * widthK,
    pw: h * 0.62 * g * widthK,
    waistY: -h * (0.41 - 0.13 * cr) - bob,
    chestY: -h * (0.6 - 0.2 * cr) - bob,
    shY: -h * (0.725 - 0.24 * cr) - bob,
  };
  const hipY = T.waistY + h * 0.01;

  const thighW = h * 0.15 * g;
  const calfW = h * 0.115 * g;
  const upperW = h * 0.105 * g;
  const foreW = h * 0.088 * g;

  // A kicker's follow-through: 0 at rest, up to 1 at the top of the swing and back down.
  const kickT = e.kickPoseT > 0 ? 1 - e.kickPoseT / SPRITE.KICK_POSE_TIME : 0;
  const kickSwing = kickT > 0 ? Math.sin(Math.PI * Math.min(1, kickT * 1.4)) : 0;
  // His right leg is on the screen's right from behind and on its left from the front.
  const kickLeg = (e.roster?.foot === 'L' ? -1 : 1) * (back >= 0 ? 1 : -1);

  // Legs. Square-on, a running stride shows as alternating knee lift; in profile it is a
  // fore-and-aft scissor. Both are blended by how far round he is turned.
  const legs = [-1, 1].map((s) => {
    const phase = cyc * s;
    const lift = Math.max(0, phase) * run * h * 0.11 * (0.4 + 0.6 * open);
    const stride = phase * run * h * 0.15 * prof * dir;
    const hx = s * h * 0.085 * g * (0.35 + 0.65 * open);
    const hip = { x: hx, y: hipY };
    const knee = {
      x: hx * (1.29 + 0.38 * cr) + stride * 0.55 + dir * prof * lift * 0.5,
      y: -h * (0.215 - 0.04 * cr) - lift * 0.75,
    };
    const ankle = { x: hx * (1.52 + 0.31 * cr) + stride, y: -h * 0.05 - lift };
    // THE KICK. His kicking leg swings through and up, toward the middle of his body — seen from
    // behind, which is how the camera always sees a kicker, that is a foot rising past his hip.
    if (kickSwing > 0 && s === kickLeg) {
      knee.x = hx * (1 - kickSwing * 0.5);
      knee.y -= kickSwing * h * 0.2;
      ankle.x = hx * (1 - kickSwing * 0.9);
      ankle.y -= kickSwing * h * 0.34;
    }
    // In profile the far leg is the one behind; shade it so the two never merge.
    const far = prof > 0.45 && s === -dir;
    return { s, hip, knee, ankle, far };
  });

  // Arms.
  const shX = T.pw * 0.4 * (0.3 + 0.7 * open);
  const shoulderY = T.shY + h * 0.065;
  const arms = [-1, 1].map((s) => {
    const sh = { x: s * shX, y: shoulderY };
    let el;
    let hd;
    if (celebrating) {
      const wave = Math.sin((CELEB.POSE_TIME - e.celebrateT) * 13) * h * 0.03;
      el = { x: sh.x + s * h * 0.13, y: sh.y - h * 0.12 };
      hd = { x: sh.x + s * h * 0.1 + wave * s, y: sh.y - h * 0.3 };
    } else if (kickSwing > 0) {
      // Arms out wide for balance through the strike.
      el = { x: sh.x + s * h * 0.12 * kickSwing, y: sh.y + h * 0.06 };
      hd = { x: sh.x + s * h * 0.24 * kickSwing, y: sh.y + h * (0.16 - 0.1 * kickSwing) };
    } else if (diving) {
      // Reaching. Away from us that is up the screen; in profile, out in front.
      el = { x: sh.x * 0.85 + dir * prof * h * 0.12, y: sh.y - h * 0.05 - back * h * 0.04 };
      hd = { x: sh.x * 0.6 + dir * prof * h * 0.26, y: sh.y - h * (0.08 + 0.14 * Math.max(0, back)) };
    } else if (holding && s === scr) {
      // The ball arm. The ball rides at his hip on the side he is running towards — see
      // `syncToCarrier` — so the hand goes to it and the elbow tucks round it.
      el = { x: s * h * 0.31 * widthK, y: -h * 0.6 - bob };
      hd = { x: s * h * 0.2 * widthK, y: -h * 0.54 - bob };
    } else {
      // Pumping, opposite the leg on the same side, and bent: nobody runs with straight arms.
      const pump = -cyc * s * run;
      const swing = pump * h * 0.15 * prof * dir;
      const rise = Math.max(0, pump) * h * 0.1 * open;
      const bend = run * h * 0.035;
      el = { x: sh.x + s * h * 0.072 * open + swing * 0.5, y: sh.y + h * 0.13 - rise * 0.4 };
      hd = { x: sh.x + s * (h * -0.035 * open - bend * open) + swing, y: sh.y + h * 0.207 - rise - bend };
    }
    if (cr > 0) {
      // Down in a stance the hands go to the turf in front of him — or onto the ball.
      const k = cr;
      el = { x: el.x + (s * shX * 0.9 - el.x) * k, y: el.y + (sh.y + h * 0.16 - el.y) * k };
      hd = { x: hd.x + (s * h * 0.07 - hd.x) * k, y: hd.y + (-h * 0.03 - hd.y) * k };
    }
    // In profile the far arm is behind the body.
    const far = prof > 0.45 && s === -dir;
    return { s, sh, el, hd, far };
  });

  // Helmet. BIG HEADS rides on the entity (set in paint) so core/ never imports from game/.
  const hs = e.headScale ?? 1;
  const rx = h * 0.17 * hs;
  const ry = h * 0.169 * hs;
  const cx = side * rx * 0.08;
  const cy = T.shY - ry * 0.78 + h * 0.02 * cr;

  // In a stance seen from behind, the arms reach forward under him and the body hides them.
  const armsBehind = cr > 0.5 && back > 0.3;

  // =============================================================================================
  // PASS ONE — the outline. Everything, fat, in black.
  // =============================================================================================
  ctx.strokeStyle = OUTLINE;
  for (const L of legs) {
    limb(ctx, L.ankle, L.knee, calfW + ol * 2, OUTLINE);
    limb(ctx, L.knee, L.hip, thighW + ol * 2, OUTLINE);
    ctx.lineWidth = ol * 2;
    ctx.beginPath();
    ctx.ellipse(L.ankle.x + dir * prof * h * 0.03, L.ankle.y + h * 0.022,
      h * 0.055 * g * (1 + 0.45 * prof), h * 0.03, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const A of arms) {
    limb(ctx, A.sh, A.el, upperW + ol * 2, OUTLINE);
    limb(ctx, A.el, A.hd, foreW + ol * 2, OUTLINE);
    ctx.lineWidth = ol * 2;
    ctx.beginPath();
    ctx.arc(A.hd.x, A.hd.y, foreW * 0.55, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineWidth = ol * 2;
  ctx.strokeStyle = OUTLINE;
  torsoPath(ctx, T);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // =============================================================================================
  // PASS TWO — colour, back to front.
  // =============================================================================================
  const drawArm = (A) => {
    const shade = A.far ? 0.22 : 0;
    const sleeve = shade ? darken(jersey, shade) : jersey;
    // SHORT SLEEVES, the way the modern game is played: the jersey stops halfway down the upper
    // arm and the rest is the man himself — or an arm sleeve if he wears one. This is the biggest
    // patch of skin on a player, and so the main thing that makes fourteen of them look like
    // fourteen different people instead of one man photocopied.
    const bare = look.sleeve === 'dark' ? u.numberEdge : look.sleeve === 'white' ? '#eef0f2' : look.skin;
    const arm = shade ? darken(bare, shade) : bare;
    limb(ctx, A.el, A.hd, foreW, arm);
    limb(ctx, A.sh, A.el, upperW, arm);
    const cuff = { x: A.sh.x + (A.el.x - A.sh.x) * 0.52, y: A.sh.y + (A.el.y - A.sh.y) * 0.52 };
    limb(ctx, A.sh, cuff, upperW * 1.1, sleeve);
    if (fine) band(ctx, A.sh, cuff, 0.72, h * 0.018, upperW * 1.02, u.sleeveBand);
    // Gloves.
    ctx.fillStyle = look.glove === 'white' ? '#f4f4f2' : look.glove === 'team' ? jersey : u.numberEdge;
    ctx.beginPath();
    ctx.arc(A.hd.x, A.hd.y, foreW * 0.55, 0, Math.PI * 2);
    ctx.fill();
    // An arm in front of the body is the same colour as the jersey behind it, so it needs a line
    // of its own or it disappears into the chest.
    if (!A.far && fine) {
      ctx.lineWidth = Math.max(1, ol * 0.6);
      ctx.strokeStyle = 'rgba(8,8,12,0.55)';
      ctx.beginPath();
      ctx.moveTo(A.sh.x, A.sh.y);
      ctx.lineTo(A.el.x, A.el.y);
      ctx.lineTo(A.hd.x, A.hd.y);
      ctx.stroke();
    }
  };

  const drawLeg = (L) => {
    const shade = L.far ? 0.22 : 0;
    const sock = shade ? darken(u.socks, shade) : u.socks;
    const pants = shade ? darken(u.pants, shade) : u.pants;
    limb(ctx, L.ankle, L.knee, calfW, sock);
    if (fine) band(ctx, L.knee, L.ankle, 0.28, h * 0.022, calfW * 0.96, u.sockBand);
    // Cleat. Pointed the way he faces in profile.
    ctx.fillStyle = look.cleat === 'white' ? '#eceef0' : '#17171b';
    ctx.beginPath();
    ctx.ellipse(L.ankle.x + dir * prof * h * 0.03, L.ankle.y + h * 0.022,
      h * 0.055 * g * (1 + 0.45 * prof), h * 0.03, 0, 0, Math.PI * 2);
    ctx.fill();
    // Pants run from the hip to just below the knee.
    const kneeLow = { x: L.knee.x, y: L.knee.y + h * 0.025 };
    limb(ctx, kneeLow, L.hip, thighW, pants);
    if (fine) {
      // The side stripe down the pants — on the outside seam square-on, the middle in profile.
      const off = L.s * thighW * 0.3 * open;
      ctx.lineWidth = Math.max(1, thighW * 0.18);
      ctx.strokeStyle = shade ? darken(u.pantsStripe, shade) : u.pantsStripe;
      ctx.beginPath();
      ctx.moveTo(L.hip.x + off, L.hip.y);
      ctx.lineTo(kneeLow.x + off, kneeLow.y - h * 0.01);
      ctx.stroke();
    }
  };

  // Far limbs first.
  for (const A of arms) if (A.far) drawArm(A);
  if (armsBehind) for (const A of arms) if (!A.far) drawArm(A);
  for (const L of legs) if (L.far) drawLeg(L);
  for (const L of legs) if (!L.far) drawLeg(L);

  // --- the jersey -------------------------------------------------------------------------------
  if (fine) {
    // One light, high and to the left, for every body on the field.
    const grad = ctx.createLinearGradient(-T.pw / 2, 0, T.pw / 2, 0);
    grad.addColorStop(0, lighten(jersey, 0.24));
    grad.addColorStop(0.42, jersey);
    grad.addColorStop(1, darken(jersey, 0.32));
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = jersey;
  }
  torsoPath(ctx, T);
  ctx.fill();

  if (fine) {
    // Belt line, and the seam where the pads sit over the chest — that seam is what reads as
    // SHOULDER PADS rather than as a wide man.
    ctx.lineWidth = Math.max(1, h * 0.014);
    ctx.strokeStyle = darken(jersey, 0.45);
    ctx.beginPath();
    ctx.moveTo(-T.tw / 2, T.waistY);
    ctx.lineTo(T.tw / 2, T.waistY);
    ctx.stroke();
    ctx.lineWidth = Math.max(1, h * 0.011);
    ctx.strokeStyle = u.sleeveBand;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * T.pw * 0.2, T.shY + h * 0.004);
      ctx.quadraticCurveTo(s * T.cw * 0.42, T.chestY - (T.chestY - T.shY) * 0.2, s * T.cw * 0.5, T.chestY);
      ctx.stroke();
    }
  }

  // The number: on the back seen from behind, on the chest from the front, nowhere in profile.
  if (h >= SPRITE.NUMBER_PX && e.num != null && open > 0.45 && cr < 0.6) {
    const backSide = back > 0;
    const px = Math.round(h * (backSide ? 0.207 : 0.16));
    const ny = backSide ? (T.shY + T.waistY) / 2 + h * 0.01 : T.shY + h * 0.17;
    ctx.save();
    ctx.scale(open, 1);
    ctx.font = `900 ${px}px "Arial Black", Impact, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(1.5, h * 0.02);
    ctx.strokeStyle = u.numberEdge;
    ctx.strokeText(String(e.num), 0, ny);
    ctx.fillStyle = e.colorAccent;
    ctx.fillText(String(e.num), 0, ny);
    ctx.restore();
  }

  // A towel tucked in at the hip. On the hip, not the middle: centred, it read as a stripe down
  // the fly.
  if (look.towel && fine && back < 0.5) {
    const tx = look.towelSide * T.tw * 0.4 + side * T.tw * 0.15;
    ctx.save();
    ctx.translate(tx, T.waistY);
    ctx.rotate(look.towelSide * 0.12);
    ctx.fillStyle = '#f3f3ef';
    ctx.strokeStyle = 'rgba(8,8,12,0.6)';
    ctx.lineWidth = Math.max(1, ol * 0.5);
    roundRect(ctx, -h * 0.022, -h * 0.004, h * 0.044, h * 0.1, h * 0.008);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (!armsBehind) for (const A of arms) if (!A.far) drawArm(A);

  // --- hair, out the back of the helmet and down over the jersey ------------------------------
  // Seen from behind and from the side; from the front the body hides it.
  if (look.hair && fine && back > -0.35) {
    const H = look.hair;
    const vis = clamp((back + 0.35) / 0.8, 0, 1);
    const spread = rx * (0.35 + 0.5 * open);
    const root = cy + ry * 0.45;
    const hang = h * H.len * (0.6 + 0.4 * vis);
    // In profile it falls from the BACK of the head, which is away from where he faces.
    const ox = -dir * prof * rx * 0.55;
    // It swings as he runs.
    const sway = -scr * run * h * 0.04;
    ctx.lineCap = 'round';
    for (let i = 0; i < H.n; i++) {
      const t = H.n === 1 ? 0 : i / (H.n - 1) - 0.5;
      const x0 = cx + ox + t * spread * 2;
      const lenK = 1 - Math.abs(t) * 0.5;
      limb(ctx, { x: x0, y: root }, { x: x0 + t * rx * 0.25 + sway, y: root + hang * lenK },
        rx * 0.3 + ol * 1.6, OUTLINE);
    }
    for (let i = 0; i < H.n; i++) {
      const t = H.n === 1 ? 0 : i / (H.n - 1) - 0.5;
      const x0 = cx + ox + t * spread * 2;
      const lenK = 1 - Math.abs(t) * 0.5;
      limb(ctx, { x: x0, y: root }, { x: x0 + t * rx * 0.25 + sway, y: root + hang * lenK },
        rx * 0.3, H.color);
    }
  }

  // --- the helmet --------------------------------------------------------------------------------
  if (fine) {
    const hg = ctx.createRadialGradient(cx - rx * 0.38, cy - ry * 0.45, rx * 0.06, cx, cy, rx * 1.15);
    hg.addColorStop(0, lighten(u.helmet, 0.6));
    hg.addColorStop(0.25, lighten(u.helmet, 0.14));
    hg.addColorStop(0.65, u.helmet);
    hg.addColorStop(1, darken(u.helmet, 0.45));
    ctx.fillStyle = hg;
  } else {
    ctx.fillStyle = u.helmet;
  }
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  if (fine) {
    // THE STRIPE runs over the crown from the forehead to the back of the neck. Drawn as the
    // projection of that great circle — a vertical line seen from behind or in front, the
    // profile of the shell seen from the side — so it is right from every angle for one ellipse.
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(cx, cy);
    ctx.scale(dir, 1);
    const sx = Math.max(0.6, rx * Math.abs(side) * 0.97);
    ctx.lineCap = 'butt';
    ctx.strokeStyle = u.numberEdge;
    ctx.lineWidth = rx * 0.32;
    ctx.beginPath();
    ctx.ellipse(0, 0, sx, ry * 0.97, 0, Math.PI * 1.68, Math.PI * 0.62, true);
    ctx.stroke();
    ctx.strokeStyle = u.stripe;
    ctx.lineWidth = rx * 0.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, sx, ry * 0.97, 0, Math.PI * 1.68, Math.PI * 0.62, true);
    ctx.stroke();
    ctx.restore();
    ctx.lineCap = 'round';

    // A team decal on the side of the shell, in profile.
    if (h >= SPRITE.MASK_PX && Math.abs(side) > 0.55) {
      drawMark(ctx, teamIdx, cx - dir * rx * 0.21, cy, rx * 0.61 * Math.abs(side), u.stripe, u.numberEdge);
    }

    if (back > 0.86) {
      ctx.fillStyle = '#101931';
      ctx.fillRect(cx - rx * 0.58, cy + ry * 0.37, rx * 1.16, ry * 0.36);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = '900 ' + ry * 0.34 + 'px system-ui, sans-serif';
      ctx.fillText(String(e.num ?? ''), cx, cy + ry * 0.67);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.36, cy - ry * 0.5, rx * 0.26, ry * 0.13, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- the face and the facemask -------------------------------------------------------------
  // Visible from the front and the side; gone once his back is turned.
  if (back < 0.3) {
    const toward = clamp(-back, 0, 1);
    const fx = cx + side * rx * 0.55;
    const fy = cy + ry * 0.24;
    const fw = rx * (0.4 + 0.75 * toward);
    const fh = ry * 0.78;
    // The face sits in the shadow of the shell.
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 1.02, ry * 1.02, 0, 0, Math.PI * 2);
    ctx.clip();
    // A touch of shadow from the shell, but not so much that every face is the same dark slot —
    // the face is one of the two places a player's own look shows at all.
    ctx.fillStyle = darken(look.skin, 0.12);
    ctx.beginPath();
    ctx.ellipse(fx, fy, fw * 0.5, fh * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (look.visor && fine) {
      const glass = ctx.createLinearGradient(0, fy - fh * 0.42, 0, fy - fh * 0.12);
      glass.addColorStop(0, '#081932');
      glass.addColorStop(0.42, '#81ddff');
      glass.addColorStop(0.57, '#22629b');
      glass.addColorStop(1, '#040918');
      ctx.fillStyle = look.visor === 'tint' || e.star || e.num % 3 === 0 ? glass : 'rgba(190,225,255,0.38)';
      ctx.fillRect(fx - fw * 0.5, fy - fh * 0.42, fw, fh * 0.3);
    }
    ctx.restore();

    if (h >= SPRITE.MASK_PX) {
      // The cage sticks out past the shell in profile, which is half of what makes it a facemask.
      const reach = dir * prof * rx * 0.2;
      ctx.strokeStyle = u.mask;
      ctx.lineWidth = Math.max(1, rx * 0.085);
      const bars = look.mask === 'cage' ? [-0.08, 0.18, 0.4] : look.mask === 'single' ? [0.2] : [-0.02, 0.3];
      ctx.beginPath();
      for (const b of bars) {
        ctx.moveTo(fx - fw * 0.52, fy + fh * b);
        ctx.lineTo(fx + fw * 0.52 + reach, fy + fh * b);
      }
      if (look.mask === 'cage' || look.mask === 'robot') {
        ctx.moveTo(fx + reach * 0.6, fy - fh * 0.1);
        ctx.lineTo(fx + reach * 0.6, fy + fh * 0.48);
      }
      // The side arm back to the hinge, seen in profile.
      if (prof > 0.3) {
        ctx.moveTo(cx - dir * rx * 0.05, cy + ry * 0.1);
        ctx.lineTo(fx - dir * fw * 0.3, fy + fh * 0.1);
      }
      ctx.stroke();
    } else {
      // Too small for bars — a single dark slot still says which way he is looking.
      ctx.fillStyle = u.mask;
      ctx.fillRect(fx - fw * 0.35, fy - fh * 0.05, fw * 0.7, Math.max(1, fh * 0.18));
    }
  }

  ctx.restore();
}

// =============================================================================================
// THE BALL AS DRAWN — see BALL.SPOT_AHEAD. Where the ball is PAINTED, which is not always where
// the simulation keeps it: before the snap it rests on the turf in front of the centre, and for
// a moment after it, it is still in the air on its way to the quarterback.
// =============================================================================================

/**
 * @returns {{ x: number, y: number, z: number, mode: 'spotted'|'toss'|'normal' }}
 */
export function ballVisual(ball) {
  const c = ball.carrier;
  if (ball.spotted && c && c === ball.spotHolder && ball.state === 'carried') {
    return { x: c.dx, y: c.dy + BALL.SPOT_AHEAD, z: BALL.SPOT_Z, mode: 'spotted' };
  }
  const t = ball.snapFx;
  if (t && t.t < BALL.SNAP_TOSS && ball.state === 'carried') {
    const k = clamp(t.t / BALL.SNAP_TOSS, 0, 1);
    const ease = 1 - (1 - k) * (1 - k);
    return {
      x: t.x + (ball.dx - t.x) * ease,
      y: t.y + (ball.dy - t.y) * ease,
      z: t.z + (ball.dz - t.z) * ease + Math.sin(Math.PI * k) * BALL.SNAP_ARC,
      mode: 'toss',
    };
  }
  return { x: ball.dx, y: ball.dy, z: ball.dz, mode: 'normal' };
}

/**
 * A player who is ON FIRE. Drawn UNDER the sprite so the body stays readable — a burning
 * player still has to be a player you can aim, not a fireball.
 *
 * Three layers: a licking outer flame, a hot inner core, and embers trailing behind him. The
 * flame shape is a few offset teardrops whose height flickers on cheap layered sines rather
 * than noise — at this size it is indistinguishable and costs nothing.
 */
export function drawFire(ctx, cam, e, layer = 'under') {
  if (!e.onFire) return;
  const p = cam.project(e.dx, e.dy, e.dz);
  if (!p.visible) return;

  const h = drawHeightOf(e) * p.s;
  if (h < 6) return;
  const t = e.fireT;

  ctx.save();

  if (layer === 'under') {
    // Embers first, so they sit behind everything.
    for (const em of e.embers) {
      const q = cam.project(em.x, em.y, em.z);
      if (!q.visible) continue;
      const a = clamp(em.life / FIRE.TRAIL_LIFE, 0, 1);
      ctx.globalAlpha = a * 0.85;
      ctx.fillStyle = a > 0.6 ? '#ffe27a' : a > 0.3 ? '#ff9b2f' : '#c2410c';
      const r = Math.max(1, 0.12 * q.s * a);
      ctx.fillRect(q.sx - r / 2, q.sy - r / 2, r, r);
    }
    // Pool of light on the turf underneath him.
    const glow = ctx.createRadialGradient(p.sx, p.sy, 1, p.sx, p.sy, h * 0.85);
    glow.addColorStop(0, 'rgba(255,150,40,0.42)');
    glow.addColorStop(1, 'rgba(255,120,20,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(p.sx - h, p.sy - h * 0.6, h * 2, h * 1.2);
  }

  ctx.translate(p.sx, p.sy);
  ctx.globalCompositeOperation = 'lighter';

  // The flame is drawn TWICE around the sprite: a big one behind so it frames the silhouette,
  // and a faint one in front so he looks engulfed rather than standing in a bonfire. Drawing it
  // only behind left a solid wedge peeking out at his feet and nothing else — the body covered
  // the rest of it.
  const layers =
    layer === 'under'
      ? [
          [1.35, '#ff5500', 0.42],
          [0.95, '#ff8c12', 0.5],
          [0.55, '#ffc23c', 0.55],
        ]
      : [
          [0.8, '#ff9b2f', 0.2],
          [0.42, '#ffe089', 0.22],
        ];

  for (const [scale, color, alpha] of layers) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    const lobes = 6;
    for (let i = 0; i < lobes; i++) {
      const fx = (i / (lobes - 1) - 0.5) * h * 0.78 * scale;
      // Each lobe breathes on its own phase so the flame never pulses as one block.
      const flick = 0.7 + 0.3 * Math.sin(t * 15 + i * 1.9) + 0.16 * Math.sin(t * 27 + i);
      const fh = h * 1.25 * scale * flick;
      const w = h * 0.17 * scale;
      ctx.moveTo(fx - w, h * 0.06);
      ctx.quadraticCurveTo(fx - w * 0.85, -fh * 0.55, fx, -fh);
      ctx.quadraticCurveTo(fx + w * 0.85, -fh * 0.55, fx + w, h * 0.06);
    }
    ctx.fill();
  }

  ctx.restore();
}

/** Spawn and age the embers behind a burning player. Cosmetic; never read back into the sim. */
export function updateFireFx(e, dt) {
  if (e.embers.length) {
    for (let i = e.embers.length - 1; i >= 0; i--) {
      const em = e.embers[i];
      em.life -= dt;
      em.y -= 1.6 * dt;
      em.z += 2.4 * dt;
      if (em.life <= 0) e.embers.splice(i, 1);
    }
  }
  if (!e.onFire) return;
  e.emberT -= dt;
  if (e.emberT <= 0) {
    e.emberT = 1 / FIRE.EMBER_RATE;
    e.embers.push({
      x: e.x + (Math.random() - 0.5) * 1.1,
      y: e.y - 0.3,
      z: e.z + 0.6 + Math.random() * 1.2,
      life: FIRE.TRAIL_LIFE * (0.6 + Math.random() * 0.6),
    });
    if (e.embers.length > 40) e.embers.shift();
  }
}

/**
 * The shockwave at the point of a monster hit — an expanding ring on the turf plus a white
 * flash. Drawn in world space so it sits at the collision, not at the screen centre.
 */
export function drawImpactBurst(ctx, cam, burst) {
  const p = cam.project(burst.x, burst.y, 0);
  if (!p.visible) return;
  const k = 1 - burst.t / CELEB.BURST_TIME; // 0 -> 1 over the life of the burst
  const r = (0.6 + k * 4.2) * p.s;

  ctx.save();
  ctx.globalAlpha = (1 - k) * 0.85;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = Math.max(2, (1 - k) * 0.35 * p.s);
  ctx.beginPath();
  ctx.ellipse(p.sx, p.sy, r, r * 0.34, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = (1 - k) * 0.5;
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = Math.max(1.5, (1 - k) * 0.2 * p.s);
  ctx.beginPath();
  ctx.ellipse(p.sx, p.sy, r * 0.62, r * 0.21, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * The ball. Deliberately oversized relative to a real football — at 30 yards downfield a
 * to-scale ball is about three pixels, and you cannot play a game you can't see.
 */
export function drawBall(ctx, cam, ball) {
  if (ball.state === 'dead') return;
  const v = ballVisual(ball);

  const g = cam.project(v.x, v.y, 0);
  if (g.visible && v.z > 0.2) {
    ctx.save();
    ctx.globalAlpha = clamp(0.3 - v.z * 0.03, 0.06, 0.3);
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(g.sx, g.sy, 0.4 * g.s, 0.14 * g.s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const p = cam.project(v.x, v.y, v.z);
  if (!p.visible) return;

  const r = Math.max(3, 0.55 * p.s);
  ctx.save();
  ctx.translate(p.sx, p.sy);

  // On the spot the ball points DOWNFIELD, straight away from the camera, so we see it nearly
  // end-on with the laces running up its length — not lying across the line of scrimmage.
  const spotted = v.mode === 'spotted';
  // On a kick the holder has it standing on its tip, laces away: tall and narrow.
  const teed = ball.kickPose === 'tee';
  const upright = spotted || teed;
  const rx = spotted ? r * 0.62 : teed ? r * 0.56 : r;
  const ry = spotted ? r * 0.5 : teed ? r * 0.95 : r * 0.62;
  if (!upright) {
    const spin = v.mode === 'toss' ? ball.snapFx.t * 40 : ball.spin;
    // A kicked ball tumbles end over end, fast.
    const fast = ball.state === 'flight' || v.mode === 'toss' || ball.kickPose === 'flight';
    ctx.rotate(fast ? spin * 0.35 : spin * 0.2);
  }

  const lg = ctx.createLinearGradient(-rx, -ry, rx, ry);
  lg.addColorStop(0, '#a3622f');
  lg.addColorStop(0.5, '#7a4420');
  lg.addColorStop(1, '#4e2a12');
  ctx.fillStyle = lg;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.lineWidth = Math.max(1, r * 0.14);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (r > 5) {
    ctx.strokeStyle = '#f2ece1';
    ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.beginPath();
    if (upright) {
      ctx.moveTo(0, -ry * 0.7);
      ctx.lineTo(0, ry * 0.2);
      for (let i = 0; i < 3; i++) {
        const y = -ry * 0.55 + i * ry * 0.3;
        ctx.moveTo(-rx * 0.18, y);
        ctx.lineTo(rx * 0.18, y);
      }
    } else {
      ctx.moveTo(-r * 0.34, 0);
      ctx.lineTo(r * 0.34, 0);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * A button badge floating over an eligible receiver. This is the whole passing interface —
 * it has to be readable at 40 yards, where the receiver himself is 40px tall.
 */
export function drawReceiverIcon(ctx, cam, receiver, label, charge = 0, open = 2) {
  // Above HIS head, not above the average head — the badge on a 6'5" receiver would otherwise
  // sit on his facemask.
  const p = cam.project(receiver.dx, receiver.dy, receiver.dz + drawHeightOf(receiver) + 0.9);
  if (!p.visible) return;

  // Bigger the better he is open, so it does not rest on telling red from green.
  const r = clamp(0.55 * p.s, 11, 26) * [0.86, 1, 1.2][open];

  // Pin wide routes to the sideline, with enough room for the full charge ring.
  const pad = 1.5 * r + 3;
  const sx = clamp(p.sx, pad, VIEW_W - pad);
  const sy = clamp(p.sy, pad, VIEW_H - pad);
  ctx.save();
  ctx.translate(sx, sy);
  if (sx !== p.sx) {
    const d = p.sx < sx ? -1 : 1;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(d * r * 1.47, 0);
    ctx.lineTo(d * r * 1.12, -r * 0.27);
    ctx.lineTo(d * r * 1.12, r * 0.27);
    ctx.fill();
  }

  // Charge ring — fills as you hold, showing the lob building up.
  if (charge > 0) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = Math.max(2, r * 0.22);
    ctx.beginPath();
    ctx.arc(0, 0, r + r * 0.38, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge);
    ctx.stroke();
  }

  ctx.fillStyle = ['rgba(90,24,24,0.9)', 'rgba(20,26,38,0.9)', 'rgba(14,92,46,0.95)'][open];
  ctx.strokeStyle = ['#ff8a6b', '#ffd23f', '#7fffa8'][open];
  ctx.lineWidth = Math.max(1.5, r * 0.16);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fff';
  setFont(ctx, r * 1.25);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, r * 0.06);
  ctx.restore();
  const hit = clamp(0.55 * p.s, 11, 26) + 8;
  return { x: sx - hit, y: sy - hit, w: hit * 2, h: hit * 2 };
}

/** Painter's algorithm: far bodies first, so near ones overlap them correctly. */
export function sortForPainter(entities) {
  return entities.slice().sort((a, b) => b.dy - a.dy);
}

export function setFont(ctx, px, weight = 900) {
  ctx.font = `${weight} ${Math.round(px)}px "Arial Black", Impact, system-ui, sans-serif`;
}

/** Chunky outlined text — the whole menu/HUD voice of the game. */
export function boldText(ctx, str, x, y, px, fill = '#fff', align = 'left', outline = 'rgba(0,0,0,0.9)') {
  setFont(ctx, px);
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = Math.max(2, px * 0.14);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = outline;
  ctx.strokeText(str, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(str, x, y);
}

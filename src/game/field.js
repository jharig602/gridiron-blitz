import { haveBadges } from '../ui/art.js';
import { FIELD, CAM, VIEW_W, VIEW_H } from '../tuning.js';
import { clamp } from '../core/mathx.js';
import { fieldPaint } from '../gl/paint.js';
import { drawSky, drawStands } from './stadium.js';

/**
 * The field, drawn entirely through camera.project() so its perspective can never disagree with
 * the players standing on it.
 *
 * Everything flat on the turf — stripes, yard lines, hashes, numbers, the first-down marker — is
 * drawn as a GROUND QUAD between two depths rather than as a stroked line. That gets correct
 * perspective foreshortening for free: a yard line 60 yards out thins down on its own, no
 * special-casing.
 */

const TURF_A = '#197547';
const TURF_B = '#125e39';
const TURF_OOB = '#08382b';
const CHALK = '#eef3ee';

/** Near and far world-y that the frustum can actually show. */
function visibleRange(cam) {
  return {
    near: cam.y - CAM.BACK + CAM.NEAR + 0.01,
    far: cam.y - CAM.BACK + CAM.FAR - 0.01,
  };
}

/**
 * Fill a quad lying flat on the turf, spanning x0..x1 and y0..y1. Callers must pre-clamp y to
 * the visible range; project() returns invisible outside it and the quad would collapse.
 */
function groundQuad(ctx, cam, x0, x1, y0, y1) {
  const a = cam.project(x0, y1); // far-left
  const b = cam.project(x1, y1); // far-right
  const c = cam.project(x1, y0); // near-right
  const d = cam.project(x0, y0); // near-left
  if (!a.visible || !c.visible) return false;
  ctx.beginPath();
  ctx.moveTo(a.sx, a.sy);
  ctx.lineTo(b.sx, b.sy);
  ctx.lineTo(c.sx, c.sy);
  ctx.lineTo(d.sx, d.sy);
  ctx.closePath();
  return true;
}

/**
 * A line painted on the turf, `thick` yards wide in the downfield direction. Enforces a ~1px
 * minimum on screen so distant lines fade rather than dropping out entirely and shimmering.
 */
function groundLine(ctx, cam, x0, x1, y, thick, color, alpha = 1) {
  const r = visibleRange(cam);
  if (y < r.near || y > r.far) return;

  const half = thick / 2;
  const y0 = clamp(y - half, r.near, r.far);
  const y1 = clamp(y + half, r.near, r.far);

  const top = cam.project(x0, y1);
  const bot = cam.project(x0, y0);
  if (!top.visible || !bot.visible) return;

  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;

  if (bot.sy - top.sy < 1) {
    // Sub-pixel: draw a flat 1px band so the line stays visible without shimmering.
    const l = cam.project(x0, y);
    const rr = cam.project(x1, y);
    if (!l.visible) {
      ctx.globalAlpha = 1;
      return;
    }
    ctx.fillRect(Math.min(l.sx, rr.sx), l.sy - 0.5, Math.abs(rr.sx - l.sx), 1);
  } else if (groundQuad(ctx, cam, x0, x1, y0, y1)) {
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Rain or snow in front of the picture. CLASSIC 2D's own: the 3D picture has real drops in it. */
export function drawFalling(ctx, sky, t) {
  if (sky.kind !== 'rain' && sky.kind !== 'snow') return;
  const wet = sky.kind === 'rain';
  const big = wet ? 1 : 0.6 + 1.1 * (sky.flake ?? 0.4);
  const white = sky.white || 0;
  const n = Math.round((wet ? 260 : 220) * sky.amount * (1 + 2 * white));
  ctx.save();
  ctx.strokeStyle = 'rgba(190,210,235,0.34)';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const near = 0.5 + ((i * 0.618) % 1);
    const y = ((i * 97.3 + t * (wet ? 1250 : 95) * near) % (VIEW_H + 40)) - 20;
    const x = ((((i * 211.7 - t * (wet ? 160 : 24) + (wet ? 0 : Math.sin(t + i) * 14)) % VIEW_W) + VIEW_W) % VIEW_W);
    if (wet) { ctx.moveTo(x, y); ctx.lineTo(x - 3 * near, y + 24 * near); } else ctx.rect(x, y, 2.6 * near * big * (1 + 4 * white), 2.6 * near * big);
  }
  if (wet) ctx.stroke(); else ctx.fill();
  if (white) { ctx.fillStyle = `rgba(225,232,242,${0.34 * white})`; ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
  ctx.restore();
}

// Reuse the painted crests and end zones at a smaller resolution. Project a few dozen
// horizontal strips, with more near the camera, so the logo stays planted as the view pans.
let paint;
const PPY = 16;
function artwork(ctx, cam, r, home, y0, y1, x0, x1) {
  if (home == null || y1 <= r.near || y0 >= r.far) return;
  if (paint?.home !== home || paint.badges !== haveBadges()) paint = { home, badges: haveBadges(), image: fieldPaint(home, PPY) };
  const far = cam.project(0, Math.min(y1, r.far));
  const near = cam.project(0, Math.max(y0, r.near));
  const top = Math.max(0, Math.round(far.sy));
  const bottom = Math.min(VIEW_H, Math.round(near.sy));
  const baseline = CAM.HORIZON;
  const yard = (sy) => clamp(cam.y - CAM.BACK + CAM.HEIGHT * CAM.FOCAL / Math.max(0.1, sy - baseline), y0, y1);
  const stride = bottom - top < 125 ? 1 : 2;
  for (let sy = top; sy < bottom; sy += stride) {
    const h = Math.min(stride, bottom - sy);
    const a = yard(sy), b = yard(sy + h);
    const q = cam.project(x0, (a + b) * 0.5);
    if (q.visible && a > b) {
      ctx.drawImage(paint.image, x0 * PPY, (110 - a) * PPY, (x1 - x0) * PPY, (a - b) * PPY,
        q.sx, sy, (x1 - x0) * q.s, h);
    }
  }
}

export function drawField(ctx, cam, state) {
  const snowy = state.sky?.kind === 'snow';
  const wet = state.sky?.kind === 'rain';
  const r = visibleRange(cam);

  // --- sky; the stands themselves come after the turf, at the bottom of this function ---------
  drawSky(ctx);

  // --- out-of-bounds ground ------------------------------------------------------------------
  ctx.fillStyle = snowy ? '#8fa2ab' : TURF_OOB;
  ctx.fillRect(0, CAM.HORIZON, VIEW_W, VIEW_H - CAM.HORIZON);

  const fieldNear = clamp(FIELD.Y_MIN, r.near, r.far);
  const fieldFar = clamp(FIELD.Y_MAX, r.near, r.far);
  if (fieldFar - fieldNear < 0.05) return;

  // --- mow stripes ---------------------------------------------------------------------------
  for (let y = FIELD.Y_MIN; y < FIELD.Y_MAX; y += 5) {
    const y0 = clamp(y, r.near, r.far);
    const y1 = clamp(y + 5, r.near, r.far);
    if (y1 - y0 < 0.02) continue;
    const even = ((y + 10) / 5) % 2 === 0;
    // Snow, but gray enough that a white yard line still shows on it.
    ctx.fillStyle = snowy ? (even ? '#93aba6' : '#89a29d') : wet ? (even ? '#195829' : '#154b23') : even ? TURF_A : TURF_B;
    if (groundQuad(ctx, cam, 0, FIELD.WIDTH, y0, y1)) ctx.fill();
  }

  if (!snowy) {
    ctx.fillStyle = 'rgba(160,235,185,0.065)';
    for (let x = 0; x < FIELD.WIDTH; x += FIELD.WIDTH / 5) {
      if (groundQuad(ctx, cam, x, x + FIELD.WIDTH / 10, fieldNear, fieldFar)) ctx.fill();
    }
  }
  const home = state.matchup?.[0];
  if (home != null) {
    artwork(ctx, cam, r, home, -10, 0, 0, FIELD.WIDTH);
    artwork(ctx, cam, r, home, 100, 110, 0, FIELD.WIDTH);
  } else {
    drawEndzone(ctx, cam, r, FIELD.Y_MIN, 0, state.homeColor || '#7a1220');
    drawEndzone(ctx, cam, r, 100, FIELD.Y_MAX, state.awayColor || '#12407a');
  }

  // --- yard lines ----------------------------------------------------------------------------
  // Full cross-field lines ONLY every 5 yards. Drawing one at every yard turns the field into a
  // ladder — real fields mark the in-between yards with short hash and sideline ticks instead.
  let lastSy = -Infinity;
  for (let y = Math.ceil(r.near / 5) * 5; y <= r.far; y += 5) {
    if (y < 0 || y > 100) continue;
    const p = cam.project(0, y);
    if (!p.visible) continue;

    const isTen = y % 10 === 0;
    const gap = Math.abs(p.sy - lastSy);
    // Level-of-detail: this is what stops the far field turning into a grey shimmer.
    if (!isTen && gap < 2.5) continue;
    if (isTen && gap < 1.2) continue;

    groundLine(ctx, cam, 0, FIELD.WIDTH, y, isTen ? 0.3 : 0.22, CHALK, 0.92);
    lastSy = p.sy;
  }

  // --- per-yard ticks: hashes through the middle, short marks inside each sideline -----------
  let lastTick = -Infinity;
  for (let y = Math.ceil(r.near); y <= r.far; y++) {
    if (y < 0 || y > 100 || y % 5 === 0) continue;
    const p = cam.project(0, y);
    if (!p.visible) continue;
    if (Math.abs(p.sy - lastTick) < 4) continue;
    lastTick = p.sy;

    groundLine(ctx, cam, FIELD.HASH_L - 0.32, FIELD.HASH_L + 0.32, y, 0.13, CHALK, 0.62);
    groundLine(ctx, cam, FIELD.HASH_R - 0.32, FIELD.HASH_R + 0.32, y, 0.13, CHALK, 0.62);
    groundLine(ctx, cam, 0, 0.85, y, 0.13, CHALK, 0.55);
    groundLine(ctx, cam, FIELD.WIDTH - 0.85, FIELD.WIDTH, y, 0.13, CHALK, 0.55);
  }

  ctx.save();
  ctx.globalAlpha = snowy ? 0.62 : 0.93;
  artwork(ctx, cam, r, home, 41.5, 58, FIELD.WIDTH / 2 - 14.1, FIELD.WIDTH / 2 + 14.1);
  ctx.restore();

  // --- goal lines, thick ---------------------------------------------------------------------
  groundLine(ctx, cam, 0, FIELD.WIDTH, 0, 0.5, '#ffffff', 1);
  groundLine(ctx, cam, 0, FIELD.WIDTH, 100, 0.5, '#ffffff', 1);

  // --- sidelines -----------------------------------------------------------------------------
  drawSideline(ctx, cam, r, -1.4, 0);
  drawSideline(ctx, cam, r, FIELD.WIDTH, FIELD.WIDTH + 1.4);

  // --- yardage numbers -----------------------------------------------------------------------
  drawNumbers(ctx, cam, r);

  const game = state.game;
  if (state.screen === 'game' && game && !game.isKickoff && ['playcall', 'presnap', 'live'].includes(game.phase)) {
    groundLine(ctx, cam, 0, FIELD.WIDTH, game.losY, 0.28, '#3096ff', game.phase === 'live' ? 0.55 : 0.9);
  }

  // --- first down marker ---------------------------------------------------------------------
  if (state.firstDownY != null) {
    const t = (Math.sin(state.time * 5) + 1) * 0.5;
    groundLine(ctx, cam, 0, FIELD.WIDTH, state.firstDownY, 0.4, '#ffd23f', 0.65 + t * 0.35);
  }

  // --- distance haze ---------------------------------------------------------------------------
  // Light, now. It used to be near-opaque at the horizon to hide the edge of the world, where the
  // turf simply stopped; the stands stand in front of that edge now, so this only has to make
  // distance read as distance.
  const fog = ctx.createLinearGradient(0, CAM.HORIZON, 0, CAM.HORIZON + 110);
  fog.addColorStop(0, 'rgba(20,26,36,0.5)');
  fog.addColorStop(1, 'rgba(20,26,36,0)');
  ctx.fillStyle = fog;
  ctx.fillRect(0, CAM.HORIZON, VIEW_W, 110);

  // --- the stands ------------------------------------------------------------------------------
  // After the turf, and safely so: every stand starts outside the field and only climbs away
  // from it, so on screen nothing in the bowl ever overlaps the playing surface.
  drawStands(ctx, cam, state);
}

function drawEndzone(ctx, cam, r, y0, y1, color) {
  const a = clamp(y0, r.near, r.far);
  const b = clamp(y1, r.near, r.far);
  if (b - a < 0.02) return;
  ctx.fillStyle = color;
  if (groundQuad(ctx, cam, 0, FIELD.WIDTH, a, b)) ctx.fill();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#000';
  if (groundQuad(ctx, cam, 0, FIELD.WIDTH, a, b)) ctx.fill();
  ctx.globalAlpha = 1;
}

function drawSideline(ctx, cam, r, x0, x1) {
  const a = clamp(FIELD.Y_MIN, r.near, r.far);
  const b = clamp(FIELD.Y_MAX, r.near, r.far);
  if (b - a < 0.02) return;
  ctx.fillStyle = CHALK;
  if (groundQuad(ctx, cam, x0, x1, a, b)) ctx.fill();
}

/**
 * Yard numbers, painted flat on the turf near each hash. Vertically squashed to fake lying on
 * the ground — a proper ground-plane text transform is not worth the cost at this size.
 */
function drawNumbers(ctx, cam, r) {
  for (let y = 10; y <= 90; y += 10) {
    if (y < r.near || y > r.far) continue;
    const p = cam.project(0, y);
    if (!p.visible) continue;

    // Real field numbers are 6ft tall, which up close fills half the screen and buries the
    // action. Only draw them where they land in a readable size band — that naturally puts
    // numbers out in the mid-field where they belong and drops them near the camera.
    const px = 2.2 * p.s;
    if (px < 10 || px > 52) continue;

    const label = String(y <= 50 ? y : 100 - y);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = CHALK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const fx of [10.5, FIELD.WIDTH - 10.5]) {
      const q = cam.project(fx, y);
      if (!q.visible) continue;
      ctx.save();
      ctx.translate(q.sx, q.sy);
      ctx.scale(1, 0.52); // flatten toward the ground plane
      ctx.font = `900 ${Math.round(px)}px "Arial Black", Impact, sans-serif`;
      ctx.fillText(label, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }
}

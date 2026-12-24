import { CAM, VIEW_W, VIEW_H, FIELD, STADIUM } from '../tuning.js';
import { clamp } from '../core/mathx.js';
import { stream } from '../core/rng.js';

/**
 * THE STADIUM, built in the world.
 *
 * It used to be a backdrop painted ABOVE THE HORIZON — and the horizon is the vanishing line, the
 * place infinitely far away. So the stands sat at infinity whatever the camera did, with a band
 * of fog between them and the end of the field, and nothing at all along the sidelines but dark
 * turf out to the edge of the screen. That is why they looked so far off.
 *
 * Now the bowl is real geometry in yards, projected by the same camera.project() as the players.
 * One cross-section — padded wall, lower bowl, a facade of lit boxes, upper deck, roof — is swept
 * along both sidelines and across the far end, a few yards off the playing surface. The stands
 * rise right beside the play, and loom as you drive towards them.
 *
 *      roof ─┐
 *            │ upper deck (rows)
 *   facade ──┤
 *            │ lower bowl (rows)
 *     wall ──┘
 *   ───────── turf ── sideline gap ── field
 *
 * The crowd is generated once into textures from a seeded PRNG, so it never boils between frames.
 * The far end stand is drawn a row at a time — every point on a row is at the same depth, so a row
 * is an exact screen rectangle. The side stands run away from the camera and are drawn in thin
 * depth slices, each an affine-mapped piece of texture.
 */

// =============================================================================================
// The cross-section. r is outward from the front wall, z is up from the turf.
// =============================================================================================

function makeProfile() {
  const S = STADIUM;
  const lowRun = S.LOWER_ROWS * S.LOWER_RUN;
  const lowTop = S.WALL_H + S.LOWER_ROWS * S.LOWER_RISE;
  const upRun = S.UPPER_ROWS * S.UPPER_RUN;
  const upBase = lowTop + S.FACADE_H;
  const upTop = upBase + S.UPPER_ROWS * S.UPPER_RISE;
  return {
    segs: [
      { kind: 'wall', ra: 0, za: 0, rb: 0, zb: S.WALL_H },
      { kind: 'lower', ra: 0, za: S.WALL_H, rb: lowRun, zb: lowTop, rows: S.LOWER_ROWS },
      { kind: 'facade', ra: lowRun, za: lowTop, rb: lowRun, zb: upBase },
      { kind: 'upper', ra: lowRun, za: upBase, rb: lowRun + upRun, zb: upTop, rows: S.UPPER_ROWS },
      { kind: 'roof', ra: lowRun + upRun, za: upTop, rb: lowRun + upRun, zb: upTop + S.ROOF_H },
    ],
    run: lowRun + upRun,
    top: upTop + S.ROOF_H,
  };
}
const PROFILE = makeProfile();

/** Where the end stand's front wall is, and where the side stands stop so they meet it. */
const END_FRONT = FIELD.Y_MAX + STADIUM.END_GAP;
const SIDE_ALONG = [STADIUM.NEAR_Y, END_FRONT];
const END_ALONG = [-STADIUM.SIDE_GAP - PROFILE.run, FIELD.WIDTH + STADIUM.SIDE_GAP + PROFILE.run];

/** The three stands, as maps from (along, r, z) to the world. */
const STANDS = {
  left: (a, r, z) => [-STADIUM.SIDE_GAP - r, a, z],
  right: (a, r, z) => [FIELD.WIDTH + STADIUM.SIDE_GAP + r, a, z],
  end: (a, r, z) => [a, END_FRONT + r, z],
};

// =============================================================================================
// Textures. Generated once per matchup — the crowd wears the two teams' colours.
// =============================================================================================

const NEUTRAL = ['#c8cad0', '#8d93a0', '#5b6270', '#d8d2c4', '#3f4653', '#a8adb8', '#1d2129'];
const FACES = ['#f0cfb3', '#d9a883', '#b98058', '#8f5c3c', '#6a4129', '#4d2e1d'];

function crowdPicker(rnd, home, away) {
  const pool = [];
  for (let i = 0; i < 8; i++) pool.push(home);
  for (let i = 0; i < 3; i++) pool.push(away);
  for (const n of NEUTRAL) pool.push(n);
  return () => rnd.pick(pool);
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/**
 * Rows of fans. Row 0 is at the TOP of the canvas (the back of the deck), so the texture reads
 * upright and maps top-to-top onto the stand.
 */
function makeCrowd(w, rows, rowPx, rnd, pick, darkBack) {
  const c = canvas(w, rows * rowPx);
  const g = c.getContext('2d');
  const seat = STADIUM.PX_PER_YARD * 0.58;
  for (let j = 0; j < rows; j++) {
    const y0 = j * rowPx;
    // The concrete of the row, then the lip of the step below it — the lip is what makes a
    // stand read as ROWS from a distance rather than as a speckled wall.
    g.fillStyle = '#151a23';
    g.fillRect(0, y0, w, rowPx);
    g.fillStyle = '#2b3342';
    g.fillRect(0, y0 + rowPx - 2, w, 2);

    let aisle = 0;
    for (let x = rnd.next() * seat; x < w; x += seat * (0.92 + rnd.next() * 0.16)) {
      // Stairs every couple of dozen seats cut the deck into sections.
      if (++aisle % 26 === 0) {
        g.fillStyle = '#232a36';
        g.fillRect(x, y0, seat * 1.6, rowPx);
        x += seat * 0.8;
        continue;
      }
      if (rnd.next() > STADIUM.OCCUPANCY) continue;
      const bob = rnd.next() * rowPx * 0.12;
      g.fillStyle = pick();
      g.fillRect(x + seat * 0.08, y0 + rowPx * 0.36 - bob, seat * 0.8, rowPx * 0.5);
      g.fillStyle = FACES[Math.floor(rnd.next() * FACES.length)];
      g.beginPath();
      g.arc(x + seat * 0.48, y0 + rowPx * 0.28 - bob, seat * 0.26, 0, Math.PI * 2);
      g.fill();
      // A few arms up — a crowd is never all sitting still.
      if (rnd.next() < 0.07) {
        g.fillRect(x + seat * 0.12, y0 - bob - rowPx * 0.12, seat * 0.16, rowPx * 0.38);
      }
    }
  }
  // Back rows sit in the shadow of whatever is above them.
  const sh = g.createLinearGradient(0, 0, 0, c.height);
  sh.addColorStop(0, darkBack);
  sh.addColorStop(0.55, 'rgba(0,0,0,0.12)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sh;
  g.fillRect(0, 0, w, c.height);
  return c;
}

function makeWall(w, h, home, away) {
  const c = canvas(w, h);
  const g = c.getContext('2d');
  g.fillStyle = '#10141b';
  g.fillRect(0, 0, w, h);
  // Padded panels in the two teams' colours — the ad boards of a stadium without inventing a brand.
  const panel = STADIUM.PX_PER_YARD * 6;
  for (let x = 0, i = 0; x < w; x += panel, i++) {
    g.fillStyle = i % 2 === 0 ? home : away;
    g.globalAlpha = 0.55;
    g.fillRect(x + 2, h * 0.2, panel - 4, h * 0.62);
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(0,0,0,0.6)';
    g.fillRect(x, 0, 2, h);
  }
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.fillRect(0, 0, w, 2);
  return c;
}

function makeFacade(w, h, rnd, accent) {
  const c = canvas(w, h);
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#20262f');
  grd.addColorStop(0.5, '#2c333e');
  grd.addColorStop(1, '#161b22');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  // Lit boxes. Warm windows against cold concrete are most of what says "stadium".
  const boxW = STADIUM.PX_PER_YARD * 2.6;
  const gap = STADIUM.PX_PER_YARD * 1.2;
  for (let x = gap * 0.5; x < w; x += boxW + gap) {
    const lit = rnd.next() < 0.74;
    const warm = 0.45 + rnd.next() * 0.35;
    g.fillStyle = lit ? `rgba(255,206,132,${warm})` : 'rgba(34,41,51,0.95)';
    g.fillRect(x, h * 0.28, boxW, h * 0.46);
    if (lit) {
      g.fillStyle = 'rgba(30,26,20,0.55)';
      const heads = 2 + Math.floor(rnd.next() * 3);
      for (let k = 0; k < heads; k++) g.fillRect(x + boxW * (0.12 + k * 0.24), h * 0.42, boxW * 0.1, h * 0.32);
    }
  }
  g.fillStyle = accent;
  g.globalAlpha = 0.65;
  g.fillRect(0, 0, w, Math.max(2, h * 0.07));
  g.fillRect(0, h - Math.max(2, h * 0.08), w, Math.max(2, h * 0.08));
  g.globalAlpha = 1;
  return c;
}

function makeRoof(w, h) {
  const c = canvas(w, h);
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#0b0f16');
  grd.addColorStop(1, '#1a202b');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.12)';
  g.fillRect(0, h - 2, w, 2);
  return c;
}

/** A soft round glow, pre-rendered once and scaled per light — a gradient per frame per lamp is waste. */
function makeGlow() {
  const c = canvas(128, 128);
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,244,214,0.55)');
  r.addColorStop(0.3, 'rgba(255,244,214,0.16)');
  r.addColorStop(1, 'rgba(255,244,214,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return c;
}

function buildTextures(home, away) {
  const rnd = stream(`stadium3d-${home}-${away}`);
  const pick = crowdPicker(rnd, home, away);
  const P = STADIUM.PX_PER_YARD;
  const set = (alongLen) => {
    const w = alongLen * P;
    return {
      wall: makeWall(w, STADIUM.WALL_H * P * 2, home, away),
      lower: makeCrowd(w, STADIUM.LOWER_ROWS, STADIUM.LOWER_ROW_PX, rnd, pick, 'rgba(0,0,0,0.55)'),
      facade: makeFacade(w, STADIUM.FACADE_H * P * 1.6, rnd, home),
      upper: makeCrowd(w, STADIUM.UPPER_ROWS, STADIUM.UPPER_ROW_PX, rnd, pick, 'rgba(0,0,0,0.35)'),
      roof: makeRoof(w, STADIUM.ROOF_H * P * 2),
    };
  };
  return {
    key: `${home}|${away}`,
    side: set(SIDE_ALONG[1] - SIDE_ALONG[0]),
    end: set(END_ALONG[1] - END_ALONG[0]),
    glow: makeGlow(),
  };
}

let tex = null;

// =============================================================================================
// Drawing.
// =============================================================================================

/**
 * The sky — everything above the stands. Drawn first, under the field.
 */
export function drawSky(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, CAM.HORIZON + 40);
  sky.addColorStop(0, '#04060b');
  sky.addColorStop(1, '#101624');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, CAM.HORIZON + 40);
}

/** The point on segment `s` a fraction `t` of the way from its bottom-front to its top-back. */
const segAt = (s, t) => ({ r: s.ra + (s.rb - s.ra) * t, z: s.za + (s.zb - s.za) * t });

/**
 * Draw a piece of texture onto the parallelogram whose corners are TL, TR and BL (screen space).
 * The fourth corner is implied. Perspective makes the true shape a slight trapezoid; slices are
 * kept thin enough that the difference is under a pixel where it matters.
 *
 * Composed onto `base` — the caller's matrix, screen shake included — rather than replacing it.
 */
function texQuad(ctx, base, img, sx, sy, sw, sh, TL, TR, BL) {
  if (sw <= 0 || sh <= 0) return;
  ctx.setTransform(base);
  ctx.transform(
    (TR.sx - TL.sx) / sw, (TR.sy - TL.sy) / sw,
    (BL.sx - TL.sx) / sh, (BL.sy - TL.sy) / sh,
    TL.sx, TL.sy,
  );
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
}

/** The far end stand: a row at a time, each row an exact rectangle on screen. */
function drawEndStand(ctx, cam, bob) {
  const T = tex.end;
  const map = STANDS.end;
  for (const s of PROFILE.segs) {
    const img = T[s.kind];
    const n = s.rows || 1;
    const rowPx = img.height / n;
    for (let j = 0; j < n; j++) {
      // Texture row 0 is the TOP of the segment, so row j counts down from the back.
      const tTop = 1 - j / n;
      const tBot = 1 - (j + 1) / n;
      const top = segAt(s, tTop);
      const bot = segAt(s, tBot);
      const [xl, yt, zt] = map(END_ALONG[0], top.r, top.z);
      const [xr] = map(END_ALONG[1], top.r, top.z);
      const [, yb, zb] = map(END_ALONG[0], bot.r, bot.z);
      const pTL = cam.project(xl, yt, zt);
      const pTR = cam.project(xr, yt, zt);
      const pBL = cam.project(xl, yb, zb);
      if (!pTL.visible || !pBL.visible) continue;
      if (pBL.sy < 0 || pTL.sy > VIEW_H) continue;
      // Rows are seen slightly from below past eye height and from above beneath it; either way
      // a row is never less than a hairline, or the deck turns to stripes.
      const h = Math.max(1, pBL.sy - pTL.sy + 0.6);
      const sy = clamp(j * rowPx + (s.rows ? bob : 0), 0, img.height - rowPx);
      ctx.drawImage(img, 0, sy, img.width, rowPx, pTL.sx, pTL.sy, pTR.sx - pTL.sx, h);
    }
  }
  // The end stand's own light towers, along its roof.
  drawLightsAlong(ctx, cam, map, END_ALONG, STADIUM.LIGHT_SPACING_END);
}

/** Light towers standing on a stand's roof, at fixed positions so the pan moves past them. */
function drawLightsAlong(ctx, cam, map, range, spacing) {
  const rBack = PROFILE.run;
  const zTop = PROFILE.top;
  for (let a = range[0] + spacing * 0.5; a < range[1]; a += spacing) {
    const foot = cam.project(...map(a, rBack, zTop));
    const head = cam.project(...map(a, rBack, zTop + 5.5));
    if (!foot.visible || !head.visible) continue;
    if (head.sy > VIEW_H || foot.sy < -40) continue;
    if (head.sx < -80 || head.sx > VIEW_W + 80) continue;
    const s = head.s;
    ctx.fillStyle = '#0a0d13';
    ctx.fillRect(head.sx - s * 0.12, head.sy, s * 0.24, foot.sy - head.sy);
    const bw = s * 4;
    const bh = s * 1.3;
    ctx.fillStyle = '#12161f';
    ctx.fillRect(head.sx - bw / 2, head.sy - bh, bw, bh);
    ctx.fillStyle = '#fff6d8';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(head.sx - bw / 2 + bw * (0.06 + i * 0.155), head.sy - bh * 0.82, bw * 0.11, bh * 0.62);
    }
    const gr = s * 9;
    ctx.drawImage(tex.glow, head.sx - gr, head.sy - bh / 2 - gr, gr * 2, gr * 2);
  }
}

// --- camera flashes, placed on the stands in the world ---------------------------------------
const flashes = [];
function drawFlashes(ctx, cam, state) {
  const hype = state.hype ?? 0.3;
  const burst = state.crowdFlash > 0;
  const rate = 4 + hype * 30 + (burst ? 130 : 0);
  flashes.acc = (flashes.acc || 0) + rate / 60;
  const eye = cam.y - CAM.BACK;
  while (flashes.acc > 1) {
    flashes.acc -= 1;
    if (flashes.length > 140) break;
    const which = Math.random();
    const deck = PROFILE.segs[Math.random() < 0.65 ? 1 : 3];
    const p = segAt(deck, Math.random());
    let w;
    if (which < 0.34) {
      w = STANDS.end(END_ALONG[0] + Math.random() * (END_ALONG[1] - END_ALONG[0]), p.r, p.z);
    } else {
      const a = eye + 35 + Math.random() * 120;
      w = STANDS[which < 0.67 ? 'left' : 'right'](Math.min(a, SIDE_ALONG[1]), p.r, p.z);
    }
    flashes.push({ w, life: 0.1 + Math.random() * 0.14, max: 0.24 });
  }
  for (let i = flashes.length - 1; i >= 0; i--) {
    const f = flashes[i];
    f.life -= 1 / 60;
    if (f.life <= 0) {
      flashes.splice(i, 1);
      continue;
    }
    const q = cam.project(f.w[0], f.w[1], f.w[2]);
    if (!q.visible) continue;
    const a = clamp(f.life / f.max, 0, 1);
    ctx.globalAlpha = a * 0.95;
    ctx.fillStyle = '#fff';
    const r = clamp(q.s * 0.25, 1.4, 5) * (0.6 + a * 0.8);
    ctx.fillRect(q.sx - r / 2, q.sy - r / 2, r, r);
  }
  ctx.globalAlpha = 1;
}

/**
 * The whole bowl. Drawn after the turf: nothing in the stands ever overlaps the playing surface
 * on screen, because every stand starts outside the field and only climbs away from it.
 */
export function drawStands(ctx, cam, state) {
  const home = state.teams?.[0]?.color || '#c8402f';
  const away = state.teams?.[1]?.color || '#2fb3a6';
  const key = `${home}|${away}`;
  if (!tex || tex.key !== key) tex = buildTextures(home, away);

  // The crowd bounces with the excitement, a pixel or two inside its own rows.
  const hype = state.hype ?? 0.3;
  const bob = Math.max(0, Math.sin((state.time || 0) * 5.2)) * (0.5 + hype * 2.5);

  // Whatever transform the caller has — the screen shake — is the base every quad builds on.
  const m = ctx.getTransform();

  ctx.save();
  drawEndStand(ctx, cam, bob);
  // Whichever side stand is further from the camera goes first.
  const leftFirst = cam.x > FIELD.WIDTH / 2;
  for (const which of leftFirst ? ['left', 'right'] : ['right', 'left']) {
    drawSideStand(ctx, cam, which, m, bob);
    ctx.setTransform(m);
  }
  drawFlashes(ctx, cam, state);
  ctx.restore();
}

/**
 * A side stand, in depth slices from far to near. Each slice of each segment is one affine quad —
 * exact for the vertical wall and facade, a close approximation for the sloped decks.
 */
function drawSideStand(ctx, cam, which, m, bob) {
  const T = tex.side;
  const P = STADIUM.PX_PER_YARD;
  const map = STANDS[which];
  const eye = cam.y - CAM.BACK;
  const yNear = Math.max(SIDE_ALONG[0], eye + CAM.NEAR + 0.5);
  const yFar = Math.min(SIDE_ALONG[1], eye + CAM.FAR - 0.5);
  if (yFar <= yNear) return;

  // Slice boundaries, geometric in depth so every slice is about the same size on screen.
  const cuts = [];
  for (let d = yNear - eye; d + eye < yFar; d *= STADIUM.SLICE_RATIO) cuts.push(d + eye);
  cuts.push(yFar);

  // Far to near, so each nearer slice paints over the overlap left to hide the seam.
  for (let i = cuts.length - 1; i > 0; i--) {
    const yb = cuts[i];
    const ya = cuts[i - 1];
    // Cull: if the front wall of a slice is off the near side of the screen, everything in it is
    // further off still — a stand only ever climbs away from the field.
    const front = cam.project(...map(ya, 0, 0));
    if (!front.visible) continue;
    if (which === 'left' && front.sx < -4) continue;
    if (which === 'right' && front.sx > VIEW_W + 4) continue;

    const yNearEdge = Math.max(yNear, ya - (yb - ya) * 0.25);
    // Texture u runs along the stand: the slice's near edge is its left, its far edge its right.
    const u0 = (yNearEdge - SIDE_ALONG[0]) * P;
    const u1 = (yb - SIDE_ALONG[0]) * P;
    for (const s of PROFILE.segs) {
      const img = T[s.kind];
      // Texture top is the top-back of the segment.
      const nearTop = cam.project(...map(yNearEdge, s.rb, s.zb));
      const farTop = cam.project(...map(yb, s.rb, s.zb));
      const nearBottom = cam.project(...map(yNearEdge, s.ra, s.za));
      if (!nearTop.visible || !farTop.visible || !nearBottom.visible) continue;
      const v0 = s.rows ? clamp(bob, 0, 3) : 0;
      texQuad(ctx, m, img, u0, v0, u1 - u0, img.height - v0, nearTop, farTop, nearBottom);
    }
  }
  ctx.setTransform(m);
  drawLightsAlong(ctx, cam, map, [SIDE_ALONG[0] + 10, SIDE_ALONG[1]], STADIUM.LIGHT_SPACING_SIDE);
}

// =============================================================================================
// The goalposts. Inserted into the painter order by main.js, like the ball, so a player in front
// of the post is in front of it and the post in front of a player is in front of him.
// =============================================================================================

const POST_GOLD = '#f2c33d';
const POST_SHADE = '#a47c16';

/** One set of posts standing on the end line at `y`. */
export function drawGoalpost(ctx, cam, y, wind = null) {
  const S = STADIUM;
  const cx = FIELD.WIDTH / 2;
  const half = S.POST_WIDTH / 2;
  const bar = S.CROSSBAR_Z;
  const top = bar + S.UPRIGHT_H;
  // The support stands just beyond the end line, away from the field; the gooseneck reaches
  // back to put the uprights exactly on the line.
  const back = y < 50 ? y - S.GOOSENECK_BACK : y + S.GOOSENECK_BACK;

  const base = cam.project(cx, back, 0);
  const neck = cam.project(cx, back, bar - 0.6);
  const mid = cam.project(cx, y, bar);
  const lb = cam.project(cx - half, y, bar);
  const rb = cam.project(cx + half, y, bar);
  const lt = cam.project(cx - half, y, top);
  const rt = cam.project(cx + half, y, top);
  if (!base.visible || !mid.visible || !lt.visible || !rt.visible) return;

  // A post BETWEEN THE CAMERA AND THE PLAY is a ghost, so it can never hide one. The camera
  // tracks the play at depth CAM.BACK, so anything nearer than that is in front of it; the post
  // firms up over the few yards behind the play and is solid from there on.
  const d = mid.d;
  const k = clamp((d - CAM.BACK) / (S.POST_FADE_FAR - CAM.BACK), 0, 1);
  const alpha = S.POST_MIN_ALPHA + (1 - S.POST_MIN_ALPHA) * k;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const thick = Math.max(1.5, S.POST_THICK * mid.s);
  const sup = Math.max(2, S.SUPPORT_THICK * base.s);
  const ol = Math.max(1, thick * 0.35);

  const stroke = (pts, w, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(pts[0].sx, pts[0].sy);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
    ctx.stroke();
  };
  const neckTop = cam.project(cx, back, bar);
  // Outline pass, then gold.
  for (const [w, c] of [[2 * ol, 'rgba(10,10,14,0.85)'], [0, null]]) {
    const gold = c == null;
    stroke([base, neck], sup + w, gold ? POST_SHADE : c);
    stroke([neck, neckTop, mid], thick * 1.2 + w, gold ? POST_GOLD : c);
    stroke([lb, rb], thick + w, gold ? POST_GOLD : c);
    stroke([lb, lt], thick + w, gold ? POST_GOLD : c);
    stroke([rb, rt], thick + w, gold ? POST_GOLD : c);
  }
  // Padding round the base of the support, in a dark wrap.
  const padTop = cam.project(cx, back, 2);
  stroke([base, padTop], sup * 1.7, '#1d2230');

  ribbons(ctx, lt, rt, wind);
  ctx.restore();
}

function ribbons(ctx, lt, rt, wind) {
  // WIND RIBBONS at the top of each upright. On a kick they are the honest read of the wind —
  // streaming out flat and snapping in a gale, hanging limp when it is calm — so a kicker can
  // look up at the posts and see what the ball is going to do, the way a real one does.
  const t = performance.now() / 1000;
  const strength = wind ? clamp(Math.abs(wind.x) / 3.4, 0, 1) : 0.25;
  const way = wind && wind.x !== 0 ? Math.sign(wind.x) : 1;
  ctx.fillStyle = '#ff5a2a';
  for (const p of [lt, rt]) {
    const len = Math.max(4, (0.7 + 0.9 * strength) * p.s);
    // Calm, it droops; in a gale it streams straight out and flutters fast.
    const droop = (1 - strength) * len * 0.75;
    const wave = Math.sin(t * (4 + strength * 10) + p.sx * 0.05) * len * (0.1 + 0.12 * strength);
    const tipX = p.sx + way * len * (0.35 + 0.65 * strength);
    ctx.beginPath();
    ctx.moveTo(p.sx, p.sy);
    ctx.lineTo(tipX, p.sy + droop + wave);
    ctx.lineTo(tipX - way * len * 0.1, p.sy + droop + len * 0.25 + wave);
    ctx.lineTo(p.sx, p.sy + len * 0.22);
    ctx.closePath();
    ctx.fill();
  }
}

/** The far posts' ribbons alone, for laying over the 3D picture. Same transform, so they stay put. */
export function drawWindRibbons(ctx, cam, wind) {
  const S = STADIUM;
  const top = S.CROSSBAR_Z + S.UPRIGHT_H;
  const [l, r] = [-1, 1].map((k) => cam.project(FIELD.WIDTH / 2 + (k * S.POST_WIDTH) / 2, FIELD.Y_MAX, top));
  if (l.visible && r.visible) ribbons(ctx, l, r, wind);
}

/** The two end lines, for the painter sort. */
export const GOALPOST_YS = [FIELD.Y_MIN, FIELD.Y_MAX];

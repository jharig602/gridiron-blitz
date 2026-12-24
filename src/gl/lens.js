import { VIEW_W, VIEW_H } from '../tuning.js';
import { clamp } from '../core/mathx.js';

/**
 * THE WEATHER ON THE CAMERA. Drops land on the glass, bend the picture behind them, and run; flakes
 * land and melt; frost creeps in from the corners on a cold day. All of it keeps to the edges: the
 * middle of the picture is where the football is.
 */
const drops = [];
let owed = 0;
let frost = null;

/** Fern-shaped ice, thick in the corners and gone well before the middle. Painted once. */
function frostPlate() {
  const c = document.createElement('canvas');
  c.width = VIEW_W / 2;
  c.height = VIEW_H / 2;
  const x = c.getContext('2d');
  x.scale(0.5, 0.5);
  x.strokeStyle = 'rgba(232,242,255,0.5)';
  const grow = (px, py, a, len, w, depth) => {
    if (depth > 4 || len < 5) return;
    const ex = px + Math.cos(a) * len;
    const ey = py + Math.sin(a) * len;
    x.lineWidth = w;
    x.beginPath(); x.moveTo(px, py); x.lineTo(ex, ey); x.stroke();
    for (let i = 1; i <= 4; i++) for (const s of [-1, 1]) grow(px + (ex - px) * (i / 4.5), py + (ey - py) * (i / 4.5), a + s * (0.75 + Math.random() * 0.35), len * (0.42 - i * 0.045), w * 0.6, depth + 1);
  };
  for (const [cx, cy] of [[0, 0], [VIEW_W, 0], [0, VIEW_H], [VIEW_W, VIEW_H]]) {
    const g = x.createRadialGradient(cx, cy, 20, cx, cy, 330);
    g.addColorStop(0, 'rgba(225,238,255,0.55)');
    g.addColorStop(1, 'rgba(225,238,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, VIEW_W, VIEW_H);
    const mid = Math.atan2(VIEW_H / 2 - cy, VIEW_W / 2 - cx);
    for (let i = 0; i < 9; i++) grow(cx, cy, mid + (i - 4) * 0.2 + Math.random() * 0.1, 110 + Math.random() * 120, 2.2, 0);
  }
  return c;
}

/** Somewhere on the glass that is not where the play is. */
function spot() {
  for (let i = 0; i < 12; i++) {
    const x = Math.random() * VIEW_W;
    const y = Math.random() * VIEW_H * 0.9;
    if (Math.abs(x - VIEW_W / 2) > VIEW_W * 0.27 || y < VIEW_H * 0.14) return [x, y];
  }
  return [40, 200];
}

/** @param pic the finished 3D picture, for the drops to bend. `dt` real seconds, 0 when paused. */
export function drawLens(ctx, pic, sky, dt) {
  const wet = sky.kind === 'rain';
  const snow = sky.kind === 'snow';
  if (!wet && !snow) { drops.length = 0; return; }
  owed += dt * sky.amount * (wet ? 4.2 : 2.6) * (1 + (sky.gust || 0) * 1.4);
  while (owed > 1) {
    owed--;
    if (drops.length > 22) continue;
    const [x, y] = spot();
    drops.push({ x, y, r: 3 + Math.random() ** 2.2 * (wet ? 13 : 9), t: 0, life: wet ? 2.5 + Math.random() * 4 : 1.6 + Math.random() * 1.6, run: wet && Math.random() < 0.3 ? 40 + Math.random() * 130 : 0, trail: 0 });
  }
  const kx = pic.width / VIEW_W;
  const ky = pic.height / VIEW_H;
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.t += dt;
    if (d.t > d.life || d.y > VIEW_H + 30) { drops.splice(i, 1); continue; }
    if (d.run && d.t > 0.7) { const s = d.run * dt * (0.4 + 0.6 * Math.abs(Math.sin(d.t * 3 + d.x))); d.y += s; d.trail = Math.min(70, d.trail + s); }
    const a = clamp(Math.min(d.t / 0.08, (d.life - d.t) / 0.7), 0, 1);
    ctx.save();
    if (snow) {
      const g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r);
      const melt = clamp(1 - d.t / d.life, 0, 1);
      g.addColorStop(0, `rgba(255,255,255,${0.75 * a * melt})`);
      g.addColorStop(0.55, `rgba(240,246,255,${0.4 * a})`);
      g.addColorStop(1, 'rgba(240,246,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(d.x - d.r, d.y - d.r, d.r * 2, d.r * 2);
      ctx.restore();
      continue;
    }
    ctx.globalAlpha = a * 0.92;
    if (d.trail > 4) {
      const g = ctx.createLinearGradient(0, d.y - d.trail, 0, d.y);
      g.addColorStop(0, 'rgba(210,225,245,0)');
      g.addColorStop(1, 'rgba(210,225,245,0.2)');
      ctx.fillStyle = g;
      ctx.fillRect(d.x - d.r * 0.4, d.y - d.trail, d.r * 0.8, d.trail);
    }
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, d.r * 0.88, d.r * (d.run ? 1.2 : 1), 0, 0, Math.PI * 2);
    ctx.clip();
    // A drop is a tiny lens: the whole neighbourhood, upside down.
    const w = d.r * 9;
    const sx = clamp(d.x - w / 2, 0, VIEW_W - w);
    const sy = clamp(d.y - w / 2, 0, VIEW_H - w);
    ctx.translate(d.x, d.y);
    ctx.scale(-1, -1);
    ctx.drawImage(pic, sx * kx, sy * ky, w * kx, w * ky, -d.r * 1.25, -d.r * 1.25, d.r * 2.5, d.r * 2.5);
    ctx.scale(-1, -1);
    const g = ctx.createRadialGradient(-d.r * 0.3, -d.r * 0.4, 0, 0, 0, d.r * 1.15);
    g.addColorStop(0, 'rgba(255,255,255,0.5)');
    g.addColorStop(0.3, 'rgba(255,255,255,0.05)');
    g.addColorStop(0.8, 'rgba(10,16,26,0.08)');
    g.addColorStop(1, 'rgba(10,16,26,0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(-d.r * 1.3, -d.r * 1.3, d.r * 2.6, d.r * 2.6);
    ctx.restore();
  }
  if (snow) {
    frost ||= frostPlate();
    ctx.save();
    ctx.globalAlpha = clamp(0.2 + 0.4 * sky.amount + (30 - sky.temp) * 0.012, 0, 0.75);
    ctx.drawImage(frost, 0, 0, VIEW_W, VIEW_H);
    ctx.restore();
  }
}

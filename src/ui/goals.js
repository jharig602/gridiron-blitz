import { CLUB, VIEW_W } from '../tuning.js';
import { boldText, roundRect } from '../core/draw.js';

/** This week's goals, while the game that decides them is going on. See season/club.js. */

const DONE = '#8fd6a0';
const fit = (ctx, str, w, px) => { ctx.font = `900 ${px}px "Arial Black", system-ui, sans-serif`; return Math.min(px, (px * w) / Math.max(1, ctx.measureText(str).width)); };

/** The pause menu's list: what they are and how far along. */
export function drawGoalSheet(ctx, goals, y) {
  const w = 560;
  const x = (VIEW_W - w) / 2;
  boldText(ctx, "THIS WEEK'S GOALS", VIEW_W / 2, y, 14, '#f5c518', 'center');
  goals.forEach((g, i) => {
    const gy = y + 26 + i * 25;
    const col = g.done ? DONE : g.blown ? '#ff8a6b' : '#e6edf6';
    boldText(ctx, g.text, x, gy, fit(ctx, g.text, w - 130, 14), col);
    boldText(ctx, g.done ? 'DONE' : g.blown ? 'GONE' : g.under ? `${g.now} SO FAR` : `${Math.max(0, g.now)} OF ${g.n}`, x + w, gy, 14, col, 'right');
  });
}

/** The final screen: which ones he got, and what it all came to. */
export function drawPaid(ctx, paid, y, t) {
  const w = 282;
  const chip = (i, text, value, on) => {
    const k = Math.min(1, Math.max(0, (t - 0.4 - i * 0.2) / 0.3));
    if (!k) return;
    const x = 55 + i * (w + 14);
    ctx.globalAlpha = k;
    ctx.fillStyle = on ? 'rgba(20,58,36,0.97)' : 'rgba(12,17,26,0.95)';
    roundRect(ctx, x, y, w, 54, 9);
    ctx.fill();
    ctx.strokeStyle = on ? DONE : 'rgba(140,170,215,0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
    boldText(ctx, text, x + 14, y + 33, fit(ctx, text, w - 74, 14), on ? '#ffffff' : 'rgba(170,186,210,0.7)');
    boldText(ctx, value, x + w - 12, y + 34, on ? 19 : 12, on ? DONE : 'rgba(170,186,210,0.7)', 'right');
    ctx.globalAlpha = 1;
  };
  paid.rows.forEach((r, i) => chip(i, r.text, r.done ? `+${r.pts}` : 'NO', r.done));
  chip(paid.rows.length, 'PRACTICE POINTS EARNED', `+${paid.earned}`, paid.earned > 0);
}

/** "Goal!", up the side of the screen, the moment it happens. One at a time. */
export function stepToasts(toasts, dt) {
  if (toasts.length && (toasts[0].t += dt) > CLUB.TOAST) toasts.shift();
}
export function drawToasts(ctx, toasts) {
  const o = toasts[0];
  if (!o) return;
  const k = Math.min(1, o.t / 0.22, (CLUB.TOAST - o.t) / 0.3);
  const w = 370;
  const x = 18 - (1 - k) * (w + 30);
  const y = 86;
  ctx.fillStyle = 'rgba(14,44,28,0.95)';
  roundRect(ctx, x, y, w, 58, 9);
  ctx.fill();
  ctx.strokeStyle = DONE;
  ctx.lineWidth = 3;
  ctx.stroke();
  boldText(ctx, `GOAL REACHED     +${o.pts} PRACTICE`, x + 18, y + 22, 12, DONE);
  boldText(ctx, o.text, x + 18, y + 45, fit(ctx, o.text, w - 36, 17), '#ffffff');
}

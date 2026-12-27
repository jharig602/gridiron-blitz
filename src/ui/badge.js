import { emblem } from './art.js';
import { TEAMS } from '../data/teams.js';
import { drawMark, lum, markCell } from '../gl/paint.js';

/** A team's name on a dark panel: its own colour if that can be read there, then its second, then white. */
export const onDark = (t) => [t.color, t.accent].find((c) => lum(c) > 0.34) || '#ffffff';

/** A team's mark in a dark disc with its colour round the edge. `r` is the mark's half-size. */
export function teamBadge(ctx, idx, x, y, r) {
  const t = TEAMS[idx];
  if (!t || emblem(ctx, markCell(idx), x, y, r * 1.48)) return;
  ctx.fillStyle = 'rgba(5,8,14,0.85)';
  ctx.beginPath();
  ctx.arc(x, y, r * 1.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = lum(t.color) > 0.12 ? t.color : t.accent;
  ctx.lineWidth = Math.max(1.2, r * 0.09);
  ctx.stroke();
  drawMark(ctx, idx, x, y, r, t.accent, lum(t.color) > 0.12 ? t.color : '#e9e9e4');
}

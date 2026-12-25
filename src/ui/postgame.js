import { VIEW_W, VIEW_H, FIELD } from '../tuning.js';
import { clamp } from '../core/mathx.js';
import { boldText, roundRect, setFont } from '../core/draw.js';
import { registerTapZones } from '../core/touch.js';
import { legend } from '../core/input.js';
import { lum } from '../gl/paint.js';
import { teamBadge } from './badge.js';
import { drawFresh } from './arcade.js';
import { drawPaid } from './goals.js';

/**
 * AFTER THE GAME: who won, how, who did it, and one button to go again. The numbers come from
 * commentary/postgame.js and the buttons are main.js's; this only draws them.
 */

const GOLD = '#ffd23f';
const PANEL = 'rgba(8,12,20,0.88)';
const readable = (t) => [t.color, t.accent].find((c) => lum(c) > 0.25) || '#ffffff';

/** Round the outside of the field at dusk, slowly, for as long as anybody wants to look. */
export function postgameCam(pg) {
  const a = 0.9 + pg.t * 0.035;
  return { type: 'tv', eye: [FIELD.WIDTH / 2 + Math.cos(a) * 34, 50 - Math.sin(a) * 44, 15], at: [FIELD.WIDTH / 2, 52, 3], fov: 0.86 };
}

function fit(ctx, str, w, px) {
  setFont(ctx, px);
  return Math.min(px, Math.floor((px * w) / Math.max(1, ctx.measureText(str).width)));
}

function box(ctx, x, y, w, h, title) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  if (title) boldText(ctx, title, x + 24, y + 32, 16, GOLD);
}

export function drawPostgame(ctx, state) {
  const pg = state.postgame;
  const { board, winner } = pg;
  const teams = state.teams;
  const score = board.score;
  ctx.fillStyle = 'rgba(4,7,13,0.52)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.globalAlpha = clamp(pg.t * 3, 0, 1);

  const w = teams[winner];
  const head = `${w.city} ${w.name} win`.toUpperCase();
  // Trophies go between the numbers and the caption, so the numbers move up a little for them.
  const tight = pg.fresh?.length > 0 || pg.goals;
  const tall = tight ? 262 : 300;
  boldText(ctx, pg.streak > 1 ? `${pg.label}   -   THAT IS ${pg.streak} WINS IN A ROW` : pg.label, VIEW_W / 2, 34, 15, '#c3cfdf', 'center');
  boldText(ctx, head, VIEW_W / 2, 82, fit(ctx, head, 1120, 46), readable(w), 'center');

  // --- the line score --------------------------------------------------------------------------
  box(ctx, 190, 102, 900, 134);
  const cols = pg.quarters.length;
  const colX = (i) => 960 - (cols - i) * 74;
  pg.quarters.forEach((q, i) => boldText(ctx, i < 4 ? String(i + 1) : 'OT', colX(i), 124, 13, '#9fb2cc', 'center'));
  boldText(ctx, 'FINAL', 1034, 124, 13, '#9fb2cc', 'center');
  [1, 0].forEach((side, row) => {
    const y = 156 + row * 50;
    const won = side === winner;
    teamBadge(ctx, state.matchup[side], 228, y, 16);
    const name = `${teams[side].city} ${teams[side].name}`;
    boldText(ctx, name, 262, y + 7, fit(ctx, name, colX(0) - 300, 21), won ? '#ffffff' : '#a9b6c9');
    pg.quarters.forEach((q, i) => boldText(ctx, q[side], colX(i), y + 7, 19, won ? '#dfe6f0' : '#a9b6c9', 'center'));
    boldText(ctx, score[side], 1034, y + 11, 32, won ? GOLD : '#a9b6c9', 'center');
  });

  // --- the two teams, side by side ----------------------------------------------------------------
  box(ctx, 60, 252, 560, tall, 'TEAM STATS');
  boldText(ctx, teams[0].abbr, 130, 312, 17, '#ffffff', 'center');
  boldText(ctx, teams[1].abbr, 550, 312, 17, '#ffffff', 'center');
  board.rows.forEach(([label, p, q], i) => {
    const y = 350 + i * (tight ? 36 : 42);
    const better = p === q ? -1 : (label === 'TURNOVERS') === (p > q) ? 1 : 0;
    boldText(ctx, p, 130, y, 23, better === 0 ? '#8fffb0' : '#e6edf6', 'center');
    boldText(ctx, q, 550, y, 23, better === 1 ? '#8fffb0' : '#e6edf6', 'center');
    boldText(ctx, label, 340, y - 6, 14, '#9fb2cc', 'center');
    const a = Math.max(0, p);
    const b = Math.max(0, q);
    if (a + b > 0) {
      const bw = 250;
      const cut = (bw * a) / (a + b);
      ctx.fillStyle = readable(teams[0]);
      ctx.fillRect(340 - bw / 2, y + 4, Math.max(0, cut - 1), 5);
      ctx.fillStyle = readable(teams[1]);
      ctx.fillRect(340 - bw / 2 + cut + 1, y + 4, Math.max(0, bw - cut - 1), 5);
    }
  });

  // --- the man who did it ---------------------------------------------------------------------------
  box(ctx, 660, 252, 560, tall, 'PLAYER OF THE GAME');
  const st = board.star;
  if (st) {
    const t = teams[st.team];
    ctx.fillStyle = t.color;
    roundRect(ctx, 684, 300, 92, 92, 10);
    ctx.fill();
    boldText(ctx, st.num ?? '', 730, 363, 46, t.accent, 'center');
    const name = st.name.toUpperCase();
    boldText(ctx, name, 796, 328, fit(ctx, name, 400, 26), '#ffffff');
    boldText(ctx, `${st.role || ''}   ${t.city} ${t.name}`.toUpperCase(), 796, 350, 13, '#9fb2cc');
    const line = st.line[0].toUpperCase() + st.line.slice(1);
    boldText(ctx, line, 796, 382, fit(ctx, line, 400, 18), GOLD);
  } else boldText(ctx, 'NOBODY PUT HIS HAND UP', 940, 350, 18, '#9fb2cc', 'center');
  board.leaders.forEach((l, i) => {
    const y = (tight ? 427 : 436) + i * (tight ? 36 : 38);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    roundRect(ctx, 684, y - 24, 512, 34, 6);
    ctx.fill();
    boldText(ctx, l.label, 698, y - 1, 12, '#9fb2cc');
    boldText(ctx, `${l.name}  ${teams[l.team].abbr}`, 812, y, 16, '#ffffff');
    boldText(ctx, l.value, 1182, y, 16, GOLD, 'right');
  });
  ctx.restore();
  // A career game can have both to show. They take turns.
  const turn = pg.goals && pg.fresh?.length ? Math.floor(pg.t / 4) % 2 : pg.goals ? 0 : 1;
  if (turn) drawFresh(ctx, pg.fresh || [], 517, pg.goals ? 9 : pg.t);
  else drawPaid(ctx, pg.goals, 517, pg.t);

  // --- and again ---------------------------------------------------------------------------------------
  const bw = 270;
  const gap = 20;
  const x0 = (VIEW_W - pg.buttons.length * bw - (pg.buttons.length - 1) * gap) / 2;
  registerTapZones(pg.buttons.map((b, i) => {
    const r = { id: `post${i}`, x: x0 + i * (bw + gap), y: 622, w: bw, h: 52 };
    const on = i === pg.index;
    ctx.fillStyle = on ? 'rgba(48,70,104,0.96)' : 'rgba(12,17,26,0.92)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 9);
    ctx.fill();
    ctx.strokeStyle = on ? GOLD : 'rgba(140,170,215,0.35)';
    ctx.lineWidth = on ? 4 : 2;
    ctx.stroke();
    boldText(ctx, b.label, r.x + bw / 2, r.y + 34, 21, on ? GOLD : '#dfe6f0', 'center');
    return r;
  }));
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,212,230,0.7)';
  ctx.textAlign = 'center';
  ctx.fillText(legend(pg.buttons.length > 1 ? 'LEFT / RIGHT to choose   -   ENTER' : 'ENTER'), VIEW_W / 2, VIEW_H - 18);
}

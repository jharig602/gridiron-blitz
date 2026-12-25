import { VIEW_W, VIEW_H } from '../tuning.js';
import { TEAMS } from '../data/teams.js';
import { roundRect } from '../core/draw.js';
import { teamBadge } from './badge.js';

/** THE MORNING PAPER, on the kitchen table. What it says is season/paper.js's; this only prints it. */

const INK = '#1d1a16';
const FADED = '#5d5548';
const SERIF = 'Georgia, "Times New Roman", serif';

function print(ctx, str, x, y, size, { weight = 400, align = 'left', colour = INK, italic = false } = {}) {
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${SERIF}`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}
/** Words in a column. Returns the y after the last line. */
function column(ctx, str, x, y, w, size, o = {}) {
  ctx.font = `${o.italic ? 'italic ' : ''}${o.weight || 400} ${size}px ${SERIF}`;
  let line = '';
  const lines = [];
  for (const word of str.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > w) { lines.push(line); line = word; } else line = next;
  }
  lines.push(line);
  lines.forEach((l, i) => print(ctx, l, o.align === 'center' ? x + w / 2 : x, y + i * size * 1.28, size, o));
  return y + lines.length * size * 1.28;
}
/** As big as it will go, on one line or two. */
function headline(ctx, str, x, y, w) {
  const at = (s, size) => { ctx.font = `900 ${size}px ${SERIF}`; return ctx.measureText(s).width; };
  const size = Math.min(78, Math.floor((60 * w) / at(str, 60)));
  if (size >= 46) { print(ctx, str, x + w / 2, y + size * 0.8, size, { weight: 900, align: 'center' }); return y + size * 0.8; }
  const words = str.split(' ');
  let cut = 1;
  for (let i = 1; i < words.length; i++) if (Math.abs(words.slice(0, i).join(' ').length - str.length / 2) < Math.abs(words.slice(0, cut).join(' ').length - str.length / 2)) cut = i;
  const two = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
  const s = Math.min(52, ...two.map((l) => Math.floor((50 * w) / Math.max(1, at(l, 50)))));
  two.forEach((l, i) => print(ctx, l, x + w / 2, y + s * 0.82 + i * s, s, { weight: 900, align: 'center' }));
  return y + s * 1.82;
}
const rule = (ctx, x, y, w, h = 1.5) => { ctx.fillStyle = INK; ctx.fillRect(x, y, w, h); };

export function drawPaper(ctx, page, team) {
  ctx.fillStyle = '#2a1e15';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  for (let y = 0; y < VIEW_H; y += 90) ctx.fillRect(0, y, VIEW_W, 3);
  if (!page) return;
  const [X, Y, W, H] = [170, 14, 940, 624];
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#ece3cf';
  roundRect(ctx, X, Y, W, H, 2);
  ctx.fill();
  ctx.restore();
  const L = X + 34;
  const w = W - 68;
  print(ctx, page.mast, X + W / 2, Y + 56, 42, { weight: 700, align: 'center' });
  rule(ctx, L, Y + 70, w, 3);
  print(ctx, page.when, L, Y + 88, 13, { colour: FADED });
  print(ctx, 'ALL THE NEWS THAT FITS', X + W / 2, Y + 88, 12, { align: 'center', colour: FADED, italic: true });
  print(ctx, 'FIVE CENTS', L + w, Y + 88, 13, { align: 'right', colour: FADED });
  rule(ctx, L, Y + 96, w);

  let y = headline(ctx, page.head, L, Y + 112, w) + 34;
  y = column(ctx, page.deck, L + 40, y, w - 80, 20, { align: 'center', italic: true }) - 8;
  rule(ctx, L, y, w);

  // The picture on the left is the score; the lead story sits under it.
  const top = y + 16;
  const pw = 350;
  ctx.fillStyle = '#c9bfa8';
  const ph = 130;
  ctx.fillRect(L, top, pw, ph);
  ctx.fillStyle = 'rgba(29,26,22,0.16)';
  for (let i = 0; i < pw; i += 6) for (let j = 0; j < ph; j += 6) ctx.fillRect(L + i, top + j, 2, 2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(L, top, pw, ph);
  // Visitors on the left, as on the scoreboard underneath.
  if (page.foe == null) teamBadge(ctx, team, L + pw / 2, top + ph / 2, 44);
  if (page.foe != null) {
    page.sides.forEach((s, i) => {
      const x = L + (i ? pw - 96 : 96);
      teamBadge(ctx, s.t, x, top + 46, 31);
      print(ctx, String(s.pts), x, top + 117, 32, { weight: 900, align: 'center' });
    });
    print(ctx, 'at', L + pw / 2, top + 54, 24, { align: 'center', italic: true });
  }
  const cap = column(ctx, page.hero || `The ${TEAMS[team].name}, in happier light.`, L, top + 154, pw, 17, { italic: !page.hero, weight: page.hero ? 700 : 400 });
  // --- how the division stands
  const by = Y + H - 44;
  if (page.table && cap + 90 < by) {
    rule(ctx, L, cap - 4, pw, 1);
    print(ctx, page.table.name.toUpperCase(), L, cap + 13, 13, { weight: 700 });
    page.table.rows.forEach((r, i) => {
      const o = { weight: r.t === team ? 700 : 400 };
      print(ctx, `${i + 1}.  ${TEAMS[r.t].city} ${TEAMS[r.t].name}`, L, cap + 32 + i * 18, 15, o);
      print(ctx, r.rec, L + pw, cap + 32 + i * 18, 15, { ...o, align: 'right' });
    });
  }
  // --- around the league
  const rx = L + pw + 32;
  const rw = w - pw - 32;
  print(ctx, 'AROUND THE LEAGUE', rx, top + 12, 15, { weight: 700 });
  rule(ctx, rx, top + 19, rw);
  let ry = top + 44;
  for (const s of page.stories) { ry = column(ctx, s, rx, ry, rw, 19) + 8; rule(ctx, rx, ry - 16, 60, 1); ry += 8; }
  // --- the corner
  if (cap < by - 6) { rule(ctx, L, by - 6, w); column(ctx, page.corner, L, by + 18, w, 16, { italic: true, align: 'center' }); }
}

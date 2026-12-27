import { VIEW_W, VIEW_H, FIELD } from '../tuning.js';
import { clamp, lerp } from '../core/mathx.js';
import { boldText, roundRect, setFont } from '../core/draw.js';
import { registerTapZones } from '../core/touch.js';
import { lum } from '../gl/paint.js';
import { teamBadge, onDark } from './badge.js';
import { onAir } from '../data/crews.js';

/**
 * THE PREGAME. Every game gets one look at the building and the matchup; a primetime game gets the
 * show: the title, a look at each side and who to watch, and the pair in the booth. Any button
 * skips it, always.
 *
 * It owns the picture and nothing else. The kickoff is already lined up and waiting underneath, and
 * main.js decides when to get on with it.
 */

const CX = FIELD.WIDTH / 2;

/** One card and one camera move. `cam(k)` runs 0 to 1 over the shot. */
const SHOTS = {
  // In over the rim of the bowl and down toward the logo.
  title: { t: 4.2, cam: (k) => ({ eye: [CX + lerp(46, 26, k), lerp(-16, 6, k), lerp(30, 13, k)], at: [CX, lerp(52, 48, k), 2], fov: 0.86 }) },
  // Low along each bench, close enough to see faces.
  away: { t: 3, cam: (k) => ({ eye: [CX + 9, lerp(36, 45, k), 2.1], at: [FIELD.WIDTH + 5, lerp(43, 52, k), 1.5], fov: 0.62 }) },
  home: { t: 3, cam: (k) => ({ eye: [CX - 9, lerp(64, 55, k), 2.1], at: [-5, lerp(57, 48, k), 1.5], fov: 0.62 }) },
  // Up off the logo, looking at the lights.
  booth: { t: 3.4, cam: (k) => ({ eye: [CX + lerp(-16, -9, k), 50 - lerp(14, 26, k), lerp(1.4, 9, k)], at: [CX, 58, lerp(5, 7, k)], fov: 0.8 }) },
  matchup: { t: 4.4, cam: (k) => ({ eye: [CX + lerp(-34, -24, k), lerp(8, 20, k), lerp(17, 11, k)], at: [CX + 3, 54, 2.5], fov: 0.84 }) },
};

/**
 * @param {object} o { big: title or null, teams, matchup: [home, away], sides: [{ record, star }] }
 */
export function createOpening(o) {
  const ids = o.big ? ['title', 'away', 'home', 'booth'] : ['matchup'];
  return { ...o, ids, i: 0, t: 0, all: 0 };
}

/** Advance it. True when it has nothing left to show. */
export function stepOpening(op, dt) {
  op.t += dt;
  op.all += dt;
  if (op.t < SHOTS[op.ids[op.i]].t) return false;
  if (op.i === op.ids.length - 1) return true;
  op.i++;
  op.t = 0;
  return false;
}

export function openingCam(op) {
  const s = SHOTS[op.ids[op.i]];
  // It keeps drifting if somebody is still talking.
  return { type: 'tv', ...s.cam(Math.min(1.25, op.t / s.t)) };
}

const main = (t) => (lum(t.color) > 0.12 ? t.color : '#e9e9e4');

/** Biggest size, up to `px`, that fits `str` in `w`. */
function fit(ctx, str, w, px) {
  setFont(ctx, px);
  return Math.min(px, Math.floor((px * w) / Math.max(1, ctx.measureText(str).width)));
}

function slab(ctx, x, y, w, h, color, a = 0.92) {
  ctx.fillStyle = `rgba(6,9,16,${a})`;
  ctx.beginPath();
  ctx.moveTo(x + 22, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - 22, y + h); ctx.lineTo(x, y + h);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + 22, y); ctx.lineTo(x + 34, y); ctx.lineTo(x + 12, y + h); ctx.lineTo(x, y + h);
  ctx.fill();
}

export function drawOpening(ctx, op) {
  const id = op.ids[op.i];
  const len = SHOTS[id].t;
  const inn = clamp(op.t / 0.42, 0, 1);
  const ease = 1 - (1 - inn) ** 3;
  const last = op.i === op.ids.length - 1;
  const out = last ? 1 : clamp((len - op.t) / 0.25, 0, 1);
  const [home, away] = op.teams;
  const gold = '#ffd23f';

  // Letterbox: it is a show until the ball is in the air.
  ctx.fillStyle = '#04060b';
  ctx.fillRect(0, 0, VIEW_W, 58);
  ctx.fillRect(0, VIEW_H - 58, VIEW_W, 58);

  ctx.save();
  ctx.globalAlpha = Math.min(ease, out);

  if (id === 'title') {
    const y = 250;
    slab(ctx, 140 - (1 - ease) * 160, y, 1000, 190, gold);
    boldText(ctx, op.head || 'PRIMETIME', VIEW_W / 2, y + 88, 92, gold, 'center');
    boldText(ctx, op.big, VIEW_W / 2, y + 146, fit(ctx, op.big, 820, 40), '#ffffff', 'center');
    boldText(ctx, `${away.name.toUpperCase()}  AT  ${home.name.toUpperCase()}`, VIEW_W / 2, y + 176, 18, '#9fb2cc', 'center');
  } else if (id === 'matchup') {
    for (const i of [1, 0]) {
      const t = op.teams[i];
      const info = op.sides[i];
      const x = (i ? 342 : 938) + (i ? -1 : 1) * (1 - ease) * 340;
      ctx.save();
      ctx.translate(x, 318);
      const g = ctx.createLinearGradient(0, -196, 0, 186);
      g.addColorStop(0, t.color);
      g.addColorStop(1, '#030a1d');
      ctx.beginPath();
      ctx.moveTo(-245, -185); ctx.lineTo(333, -185);
      ctx.lineTo(245, 185); ctx.lineTo(-333, 185); ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.clip();
      ctx.strokeStyle = t.accent;
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.fillStyle = '#ffffff10';
      for (let j = -360; j < 500; j += 56) {
        ctx.fill(new Path2D('M' + j + ' -185h21l-88 370h-21Z'));
      }
      teamBadge(ctx, op.matchup[i], 0, -62, 82);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#cfddfa';
      ctx.font = '800 20px system-ui, sans-serif';
      ctx.fillText(t.city.toUpperCase(), 0, 81, 400);
      ctx.fillStyle = '#fff';
      ctx.font = 'italic 900 48px system-ui, sans-serif';
      ctx.fillText(t.name.toUpperCase(), 0, 128, 438);
      const star = info.star;
      const note = [info.record, star && ('★ ' + star.role + '  ' + star.name.last.toUpperCase())].filter(Boolean);
      ctx.fillStyle = gold;
      ctx.font = '800 18px system-ui, sans-serif';
      ctx.fillText(note.join('    /    '), 0, 161, 420);
      ctx.restore();
    }
    boldText(ctx, 'VS', 640, 341, 58, gold, 'center');
    if (op.tag) boldText(ctx, op.tag, 640, 111, 32, gold, 'center');
    slab(ctx, 300, 526, 680, op.sky ? 75 : 46, gold);
    boldText(ctx, `ON THE CALL    ${onAir.crew.pbp.name}  &  ${onAir.crew.color.name}`, 640, 556, 19, '#dfe6f0', 'center');
    if (op.sky) boldText(ctx, op.sky, 640, 583, 17, '#9fd2ff', 'center');
  } else if (id === 'booth') {
    slab(ctx, 240 - (1 - ease) * 160, 440, 800, 128, gold);
    boldText(ctx, 'IN THE BOOTH', VIEW_W / 2, 480, 18, '#9fb2cc', 'center');
    const names = `${onAir.crew.pbp.name}  &  ${onAir.crew.color.name}`;
    boldText(ctx, names, VIEW_W / 2, 528, fit(ctx, names, 700, 42), '#ffffff', 'center');
    if (op.sky) boldText(ctx, op.sky, VIEW_W / 2, 556, 17, '#9fd2ff', 'center');
  } else {
    const i = id === 'home' ? 0 : 1;
    const x = 90 - (1 - ease) * 260;
    slab(ctx, x, 398, 760, 178, main(op.teams[i]));
    side(ctx, op, i, x, 402, 760, true);
  }
  ctx.restore();

  registerTapZones([{ id: 'skip-opening', x: 0, y: 0, w: VIEW_W, h: VIEW_H }]);
  boldText(ctx, 'PRESS ANY BUTTON TO KICK OFF', VIEW_W - 34, VIEW_H - 24, 14, 'rgba(170,186,208,0.8)', 'right');
}

/** One team: its mark, its name, its record, and the man to watch. */
function side(ctx, op, i, x, y, w, wide = false) {
  const t = op.teams[i];
  const info = op.sides[i];
  teamBadge(ctx, op.matchup[i], x + 106, y + 86, 48);
  const tx = x + 188;
  const room = w - 220;
  boldText(ctx, t.city.toUpperCase(), tx, y + 46, fit(ctx, t.city.toUpperCase(), room, 20), '#c3cfdf', 'left');
  const name = t.name.toUpperCase();
  boldText(ctx, name, tx, y + 90, fit(ctx, name, room, wide ? 52 : 40), onDark(t), 'left');
  if (info.record) boldText(ctx, info.record, tx, y + 118, 19, '#ffffff', 'left');
  if (info.star) {
    const s = info.star;
    const text = wide ? `WATCH FOR  #${s.num} ${s.name.first} ${s.name.last}, ${s.role}`.toUpperCase() : `★ ${s.role} ${s.name.last}`.toUpperCase();
    boldText(ctx, text, tx, y + 148, fit(ctx, text, room, 19), '#ffd23f', 'left');
  }
}

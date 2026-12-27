import { modeArt } from './art.js';
import { VIEW_W } from '../tuning.js';
import { clamp } from '../core/mathx.js';
import { boldText, roundRect } from '../core/draw.js';
import { addScroller } from '../core/touch.js';

/**
 * A selectable, scrolling, columned list.
 *
 * Career mode is seven screens that are all the same shape: a title, some columns, a cursor, and
 * a couple of actions. Written seven times that is seven places for the scrolling to be subtly
 * different and seven places to fix a bug. Written once it is a data format — each screen supplies
 * rows and a column spec and gets identical behaviour.
 *
 * Rows are plain objects. A column is `{ label, w, get(row), colour?(row), align? }`.
 */

export function createList() {
  return { index: 0, top: 0, navLock: 0, dir: '' };
}

/** Held this long before it starts to run, and then this long a row. A stick pushed all the way runs faster. */
const REPEAT = { WAIT: 0.34, ROW: 0.075, FAST: 0.045 };

/** Rows come and go: a man is released, the other franchise's list is shorter. */
function keepIn(list, len, visible) {
  list.index = clamp(list.index, 0, Math.max(0, len - 1));
  list.top = clamp(list.top, 0, Math.max(0, len - visible));
}

/** Slide the window. The cursor goes with it only when it would be left behind, off the screen. */
export function scrollList(list, top, len, visible) {
  list.top = top;
  list.index = clamp(list.index, top, top + visible - 1);
  keepIn(list, len, visible);
}

/**
 * Move the cursor. Returns true if it moved, so callers can make a noise about it.
 *
 * A press moves one row AT ONCE, however fast the presses come, and a key held down starts to run after a moment:
 * holding is how anyone gets down a forty-row table. So `keys` are HELD keys here, not presses.
 */
export function navList(list, len, keys, dt, visible) {
  if (!len) return false;
  const dir = ['up', 'down', 'pageUp', 'pageDown', 'home', 'end'].find((k) => keys[k]) || '';
  const again = dir === list.dir;
  list.dir = dir;
  list.navLock = Math.max(0, list.navLock - dt);
  if (!dir || (again && list.navLock > 0)) return false;
  list.navLock = !again ? REPEAT.WAIT : keys.repeat ? REPEAT.FAST : REPEAT.ROW;

  const moved = { up: -1, down: 1, pageUp: -visible, pageDown: visible, home: -len, end: len }[dir];
  list.index = clamp(list.index + moved, 0, len - 1);
  // Keep the cursor inside the window, scrolling only as far as it has to.
  if (list.index < list.top) list.top = list.index;
  if (list.index >= list.top + visible) list.top = list.index - visible + 1;
  list.top = clamp(list.top, 0, Math.max(0, len - visible));
  return true;
}

/**
 * Draw the list and register a tap zone per visible row.
 *
 * `tapId` prefixes the zone ids so two lists on one screen cannot collide — the trade screen has
 * exactly that, and without the prefix a tap on the right-hand table moves the left-hand cursor.
 */
export function drawList(ctx, list, rows, cols, opts) {
  const { x, y, w, rowH = 30, visible = 10, tapId = 'row', accent = '#ffd23f', empty = 'NOTHING HERE' } = opts;

  // Header
  let cx = x + 12;
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(150,170,200,0.75)';
  for (const c of cols) {
    ctx.textAlign = c.align || 'left';
    ctx.fillText(c.label.toUpperCase(), c.align === 'right' ? cx + c.w - 8 : cx + (c.pad || 0), y - 8);
    cx += c.w;
  }
  ctx.fillStyle = 'rgba(140,170,215,0.25)';
  ctx.fillRect(x, y - 2, w, 1);

  if (!rows.length) {
    boldText(ctx, empty, x + w / 2, y + 40, 17, 'rgba(150,170,200,0.6)', 'center');
    return [];
  }

  keepIn(list, rows.length, visible);
  if (rows.length > visible) {
    addScroller({ list, x, y, w, h: visible * rowH, rowH, most: rows.length - visible, top: () => list.top,
      scrollTo: (top) => scrollList(list, top, rows.length, visible) });
  }

  const zones = [];
  const shown = rows.slice(list.top, list.top + visible);
  shown.forEach((row, k) => {
    const idx = list.top + k;
    const ry = y + k * rowH;
    const sel = idx === list.index;

    if (sel) {
      ctx.fillStyle = '#14488a';
      roundRect(ctx, x, ry + 2, w, rowH - 4, 5);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      roundRect(ctx, x, ry + 2, w, rowH - 4, 5);
      ctx.stroke();
    } else if (k % 2) {
      ctx.fillStyle = '#31518833';
      ctx.fillRect(x, ry + 2, w, rowH - 4);
    }

    let colX = x + 12;
    ctx.font = `${sel ? 800 : 600} 14px system-ui, sans-serif`;
    for (const c of cols) {
      const val = c.get(row);
      if (val != null && val !== '') {
        ctx.fillStyle = c.colour?.(row) || (sel ? '#ffffff' : 'rgba(210,222,238,0.9)');
        ctx.textAlign = c.align || 'left';
        ctx.fillText(String(val), c.align === 'right' ? colX + c.w - 8 : colX + (c.pad || 0), ry + rowH / 2 + 5);
      }
      colX += c.w;
    }
    zones.push({ id: `${tapId}:${idx}`, x, y: ry, w, h: rowH });
  });

  // Scroll position, only when there is something off-screen to hint at.
  if (rows.length > visible) {
    const trackH = visible * rowH;
    const thumbH = Math.max(24, trackH * (visible / rows.length));
    const t = list.top / Math.max(1, rows.length - visible);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(ctx, x + w + 5, y, 9, trackH, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(160,185,220,0.7)';
    roundRect(ctx, x + w + 5, y + t * (trackH - thumbH), 9, thumbH, 4);
    ctx.fill();

    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(150,170,200,0.6)';
    ctx.textAlign = 'right';
    ctx.fillText(`${list.index + 1} / ${rows.length}`, x + w, y + trackH + 16);
  }
  return zones;
}

/** A row of actions across the bottom. Returns tap zones so the caller can register them. */
export function drawActions(ctx, actions, y, activeIndex = -1) {
  const gap = 14;
  ctx.font = '800 15px system-ui, sans-serif';
  // A busy hub has ten of these. They shrink together rather than run off both ends.
  const natural = actions.map((a) => ctx.measureText(a.label.toUpperCase()).width + 34);
  const size = Math.min(1, (VIEW_W - 40 - gap * (actions.length - 1)) / natural.reduce((s, v) => s + v, 0));
  const widths = natural.map((v) => v * size);
  const total = widths.reduce((s, v) => s + v, 0) + gap * (actions.length - 1);
  let x = (VIEW_W - total) / 2;
  const zones = [];

  actions.forEach((a, i) => {
    const w = widths[i];
    const on = i === activeIndex;
    const dim = a.disabled;
    ctx.fillStyle = dim ? 'rgba(14,20,32,0.6)' : on ? '#174892' : '#112646';
    roundRect(ctx, x, y, w, 36, 7);
    ctx.fill();
    ctx.strokeStyle = dim ? 'rgba(120,140,170,0.2)' : on ? '#ffd23f' : 'rgba(140,170,215,0.35)';
    ctx.lineWidth = on ? 3 : 2;
    roundRect(ctx, x, y, w, 36, 7);
    ctx.stroke();
    boldText(ctx, a.label.toUpperCase(), x + w / 2, y + 24, 15 * size,
      dim ? 'rgba(150,165,190,0.4)' : on ? '#ffd23f' : '#cfdcec', 'center');
    if (!dim) zones.push({ id: `act:${a.id}`, x, y, w, h: 36 });
    x += w + gap;
  });
  return zones;
}

/** The dark panel every career screen sits on. */
export function drawFrame(ctx, title, subtitle) {
  ctx.fillStyle = '#060e1f';
  ctx.fillRect(0, 0, VIEW_W, 720);

  // A band behind the heading, so a long team name never runs into the table below it.
  const grad = ctx.createLinearGradient(0, 0, 0, 96);
  grad.addColorStop(0, '#164585');
  grad.addColorStop(1, 'rgba(8,11,18,0.2)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, 96);

  ctx.save();
  ctx.globalAlpha = 0.38;
  modeArt(ctx, 1, 0, 0, 262, 81);
  modeArt(ctx, 1, VIEW_W - 262, 0, 262, 81);
  ctx.restore();
  boldText(ctx, title, VIEW_W / 2, 46, 30, '#ffd23f', 'center');
  if (subtitle) {
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(190,206,228,0.8)';
    ctx.textAlign = 'center';
    ctx.fillText(subtitle, VIEW_W / 2, 72);
  }
}

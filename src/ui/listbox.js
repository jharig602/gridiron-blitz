import { VIEW_W } from '../tuning.js';
import { clamp } from '../core/mathx.js';
import { boldText, roundRect } from '../core/draw.js';
import { registerTapZones } from '../core/touch.js';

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
  return { index: 0, top: 0, navLock: 0 };
}

/**
 * Move the cursor. Returns true if it moved, so callers can make a noise about it.
 *
 * `navLock` is a repeat delay rather than an edge, because holding down is how anyone navigates a
 * forty-row table and requiring forty discrete presses is hostile.
 */
export function navList(list, len, keys, dt, visible) {
  if (!len) return false;
  list.navLock = Math.max(0, list.navLock - dt);

  let moved = 0;
  if (keys.up) moved = -1;
  else if (keys.down) moved = 1;
  else if (keys.pageUp) moved = -visible;
  else if (keys.pageDown) moved = visible;

  if (!moved) return false;
  if (list.navLock > 0) return false;
  list.navLock = keys.repeat ? 0.07 : 0.16;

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
    registerTapZones([]);
    return [];
  }

  const zones = [];
  const shown = rows.slice(list.top, list.top + visible);
  shown.forEach((row, k) => {
    const idx = list.top + k;
    const ry = y + k * rowH;
    const sel = idx === list.index;

    if (sel) {
      ctx.fillStyle = 'rgba(52,74,110,0.92)';
      roundRect(ctx, x, ry + 2, w, rowH - 4, 5);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      roundRect(ctx, x, ry + 2, w, rowH - 4, 5);
      ctx.stroke();
    } else if (k % 2) {
      ctx.fillStyle = 'rgba(255,255,255,0.028)';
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
    ctx.fillRect(x + w + 6, y, 4, trackH);
    ctx.fillStyle = 'rgba(160,185,220,0.55)';
    ctx.fillRect(x + w + 6, y + t * (trackH - thumbH), 4, thumbH);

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
    ctx.fillStyle = dim ? 'rgba(14,20,32,0.6)' : on ? 'rgba(48,70,104,0.96)' : 'rgba(14,20,32,0.92)';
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
  ctx.fillStyle = '#080b12';
  ctx.fillRect(0, 0, VIEW_W, 720);

  // A band behind the heading, so a long team name never runs into the table below it.
  const grad = ctx.createLinearGradient(0, 0, 0, 96);
  grad.addColorStop(0, 'rgba(26,38,58,0.95)');
  grad.addColorStop(1, 'rgba(8,11,18,0.2)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, 96);

  boldText(ctx, title, VIEW_W / 2, 46, 30, '#ffd23f', 'center');
  if (subtitle) {
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(190,206,228,0.8)';
    ctx.textAlign = 'center';
    ctx.fillText(subtitle, VIEW_W / 2, 72);
  }
}

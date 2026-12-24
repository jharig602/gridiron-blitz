import { VIEW_W, VIEW_H, RULES } from '../tuning.js';
import { clamp } from '../core/mathx.js';
import { boldText, roundRect } from '../core/draw.js';
import { registerTapZones, isTouchEnabled } from '../core/touch.js';
import { labelFor, onPad } from '../core/input.js';
import { OFFENSE_SET, DEFENSE_SET, routeFor } from '../game/formations.js';

/**
 * THE PLAY-SELECT SCREEN: nine plays at a time, three by three.
 *
 * Up and down pick the row, and the three buttons under your thumb ARE the three columns, so a call
 * is one flick and one press. Left and right turn the page. Nothing here changes state; the input
 * half is `updatePlayCall` in main.js.
 */
const badge = (slot, i) => labelFor((onPad(slot) ? ['b', 'a', 'c'] : ['a', 'b', 'c'])[i], slot).replace('NUM', '').trim();

/** The play, drawn the way it would be on a whiteboard. Same formation and route data the sim runs. */
function diagram(ctx, card, x, y, w, h, defense) {
  ctx.save();
  ctx.beginPath();
  roundRect(ctx, x, y, w, h, 6);
  ctx.fillStyle = 'rgba(24,66,38,0.95)';
  ctx.fill();
  ctx.clip();
  const low = defense ? -3 : -8;
  const span = defense ? 33 : 35;
  const X = (v) => x + w / 2 + (v * w) / 44;
  const Y = (v) => y + h - ((v - low) * h) / span;
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, Y(0));
  ctx.lineTo(x + w, Y(0));
  ctx.stroke();

  const dot = (dx, dy, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X(dx), Y(dy), 2.4, 0, Math.PI * 2); ctx.fill(); };
  const path = (pts, col, wide = 2) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = wide;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([a, b], i) => (i ? ctx.lineTo(X(a), Y(b)) : ctx.moveTo(X(a), Y(b))));
    ctx.stroke();
    const [ax, ay] = pts[pts.length - 2];
    const [bx, by] = pts[pts.length - 1];
    const t = Math.atan2(Y(by) - Y(ay), X(bx) - X(ax));
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(X(bx) + Math.cos(t) * 4, Y(by) + Math.sin(t) * 4);
    ctx.lineTo(X(bx) + Math.cos(t + 2.4) * 5, Y(by) + Math.sin(t + 2.4) * 5);
    ctx.lineTo(X(bx) + Math.cos(t - 2.4) * 5, Y(by) + Math.sin(t - 2.4) * 5);
    ctx.fill();
  };

  if (defense) {
    let budget = card.rush ?? 2;
    const seat = {};
    let dropped = false;
    for (const d of DEFENSE_SET) {
      const n = (seat[d.role] = (seat[d.role] ?? -1) + 1);
      let comes = false;
      if (d.role === 'DL' && card.dropDL && !dropped) dropped = true;
      else if (d.role !== 'CB' && budget > 0) { comes = true; budget--; }
      if (comes) path([[d.dx, d.dy], [d.dx * 0.35, -2.4]], '#ff7a5a');
      else if (d.role === 'CB' && card.cbMan) path([[d.dx, d.dy], [d.dx, d.dy + 7]], '#ffe08a', 1.6);
      else {
        const z = card.zones?.[d.role];
        const s = z ? z[n % z.length] : { dx: d.dx, depth: d.dy + 4 };
        ctx.fillStyle = 'rgba(127,182,255,0.32)';
        ctx.beginPath();
        ctx.ellipse(X(clamp(s.dx, -18, 18)), Y(Math.min(s.depth, 26)), w * 0.13, h * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      dot(d.dx, d.dy, '#fff');
    }
  } else if (card.kind === 'fg' || card.kind === 'punt' || card.kind === 'kneel' || card.kind === 'spike') {
    if (card.kind === 'fg') {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.3, y + h * 0.16); ctx.lineTo(x + w * 0.3, y + h * 0.56);
      ctx.lineTo(x + w * 0.7, y + h * 0.56); ctx.lineTo(x + w * 0.7, y + h * 0.16);
      ctx.moveTo(x + w * 0.5, y + h * 0.56); ctx.lineTo(x + w * 0.5, y + h * 0.88);
      ctx.stroke();
    } else if (card.kind === 'punt') path([[-12, -5], [-6, 12], [2, 20], [9, 19], [14, 11]], '#ffd23f', 2.4);
    else if (card.kind === 'kneel') path([[0, 8], [0, -5]], '#ffd23f', 2.4);
    else path([[0, 5], [3, -3]], '#ffd23f', 3);
  } else {
    const elig = OFFENSE_SET.filter((s) => s.eligible);
    const ball = card.handoffTo ?? card.pitchTo;
    elig.forEach((s, i) => {
      if (card.kind !== 'pass' && i === ball) return;
      const r = routeFor(card.assign?.[i] || 'go', s.dx < 0 ? -1 : 1);
      path([[s.dx, s.dy], ...r.map((p) => [clamp(s.dx + p.x, -20, 20), Math.min(25, s.dy + p.y)])], card.kind === 'pass' ? '#ffe08a' : 'rgba(255,255,255,0.35)', card.kind === 'pass' ? 2 : 1.3);
    });
    if (card.kind === 'option') {
      const side = card.optionSide || 1;
      path([[0, -3.6], [side * 8, -2], [side * 11, 12]], '#ffd23f', 2.6);
      path([[-2.4, -6.2], [side * 14, -4], [side * 17, 10]], '#ff9a5a', 1.8);
    } else if (card.kind !== 'pass' && elig[ball || 0]) {
      const s = elig[ball || 0];
      const lane = card.kind === 'pitch' ? (card.optionSide || 1) * 14 : (card.runLane || 0) * 9;
      path([[s.dx, s.dy], [lane * 0.55, -2], [lane, 15]], '#ffd23f', 2.8);
    }
    for (const s of OFFENSE_SET) dot(s.dx, s.dy, '#fff');
  }
  ctx.restore();
}

function grid(ctx, seat, x, y, w, two, zones) {
  const c = seat.call;
  const page = c.pages[c.page];
  const gap = two ? 7 : 10;
  const cw = (w - gap * 2) / 3;
  const ch = two ? 76 : 98;
  const p2 = seat.slot === 1;
  const who = two ? `P${seat.slot + 1}   ` : '';

  if (c.locked) {
    boldText(ctx, `${who}LOCKED IN`, x + w / 2, y + 160, two ? 26 : 30, '#8fd6a0', 'center');
    return;
  }
  boldText(ctx, `${who}${page.title}`, x + w / 2, y - 14, two ? 21 : 26, '#ffd23f', 'center');
  if (c.pages.length > 1) {
    for (const [id, bx, glyph] of [['page-prev', x, '‹'], ['page-next', x + w - 96, '›']]) {
      ctx.fillStyle = 'rgba(14,20,32,0.92)';
      roundRect(ctx, bx, y - 38, 96, 30, 7);
      ctx.fill();
      boldText(ctx, glyph === '‹' ? '‹ PAGE' : 'PAGE ›', bx + 48, y - 17, 15, '#b9c8de', 'center');
      if (zones) zones.push({ id, x: bx, y: y - 42, w: 96, h: 38 });
    }
    c.pages.forEach((_, i) => {
      ctx.fillStyle = i === c.page ? '#ffd23f' : 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.arc(x + w / 2 + (i - (c.pages.length - 1) / 2) * 15, y - 48, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  page.cards.forEach((card, i) => {
    const row = Math.floor(i / 3);
    const cx = x + (i % 3) * (cw + gap);
    const cy = y + row * (ch + gap);
    const on = row === c.row;
    ctx.save();
    ctx.globalAlpha = on ? 1 : 0.68;
    ctx.fillStyle = on ? 'rgba(36,54,84,0.97)' : 'rgba(12,17,27,0.94)';
    roundRect(ctx, cx, cy, cw, ch, 9);
    ctx.fill();
    ctx.strokeStyle = on ? '#ffd23f' : 'rgba(140,170,215,0.28)';
    ctx.lineWidth = on ? 3 : 1.5;
    roundRect(ctx, cx, cy, cw, ch, 9);
    ctx.stroke();
    const dw = two ? 64 : 92;
    diagram(ctx, card, cx + 6, cy + 6, dw - 4, ch - 12, seat.onDefense);
    const tx = cx + dw + 9;
    const tw = cx + cw - tx - 8;
    // Two lines for the name if it needs them: these are read at a glance from a couch.
    const words = card.name.split(' ');
    const size = two ? 13 : 18;
    ctx.font = `900 ${size}px "Arial Black", system-ui, sans-serif`;
    const lines = [''];
    for (const word of words) {
      const t = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
      if (ctx.measureText(t).width > tw && lines[lines.length - 1] && lines.length < 2) lines.push(word); else lines[lines.length - 1] = t;
    }
    lines.forEach((l, k) => {
      ctx.font = `900 ${size}px "Arial Black", system-ui, sans-serif`;
      const wide = ctx.measureText(l).width;
      boldText(ctx, l, tx, cy + (two ? 21 : 28) + k * (size + 3), wide > tw ? (size * tw) / wide : size, '#fff');
    });
    if (!two) {
      ctx.font = '600 11.5px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(190,205,225,0.78)';
      ctx.textAlign = 'left';
      let line = '';
      let ly = cy + 28 + lines.length * 20 - 4;
      for (const word of String(card.blurb || '').split(' ')) {
        if (ctx.measureText(`${line} ${word}`).width > tw && line) { ctx.fillText(line, tx, ly); ly += 14; line = word; if (ly > cy + ch - 6) { line = ''; break; } } else line = line ? `${line} ${word}` : word;
      }
      if (line && ly <= cy + ch - 6) ctx.fillText(line, tx, ly);
    }
    if (on) {
      const s = two ? 20 : 25;
      const name = badge(p2 ? 1 : 0, i % 3);
      const bw = name.length > 2 ? s + (name.length - 2) * 9 : s;
      ctx.fillStyle = '#ffd23f';
      roundRect(ctx, cx + cw - bw - 6, cy + ch - s - 6, bw, s, 6);
      ctx.fill();
      boldText(ctx, name, cx + cw - bw / 2 - 6, cy + ch - s / 2 + (two ? -1 : 0), two ? 14 : 17, '#1a1405', 'center');
    }
    if (c.star && c.star.id === card.id) boldText(ctx, '★', cx + cw - 9, cy + (two ? 19 : 24), two ? 15 : 19, '#ffd23f', 'right');
    ctx.restore();
    if (zones) zones.push({ id: i, x: cx, y: cy, w: cw, h: ch });
  });
}

export function drawPlayGrid(ctx, state, g) {
  const seats = state.seats.filter((s) => s.active && s.call?.pages);
  if (!seats.length) return;
  const two = seats.length > 1;
  const y = two ? 392 : 316;
  ctx.save();
  const scrim = ctx.createLinearGradient(0, y - 150, 0, VIEW_H);
  scrim.addColorStop(0, 'rgba(4,7,13,0)');
  scrim.addColorStop(0.28, 'rgba(4,7,13,0.78)');
  scrim.addColorStop(1, 'rgba(4,7,13,0.95)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, y - 150, VIEW_W, VIEW_H - y + 150);

  // One finger, one mouse: they belong to player one.
  const zones = [];
  if (two) seats.forEach((s, i) => grid(ctx, s, 24 + i * 628, y, 604, true, s.slot === 0 ? zones : null));
  else grid(ctx, seats[0], (VIEW_W - 1000) / 2, y, 1000, false, zones);

  const bottom = y + 3 * (two ? 76 : 98) + 2 * (two ? 7 : 10);
  const pc = clamp(g.playClock / RULES.PLAY_CLOCK, 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(140, bottom + 10, 1000, 6);
  ctx.fillStyle = pc < 0.3 ? '#ff6b4a' : '#ffd23f';
  ctx.fillRect(140, bottom + 10, 1000 * pc, 6);

  const star = seats[0].call.star;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,212,228,0.8)';
  ctx.textAlign = 'center';
  ctx.fillText(isTouchEnabled()
    ? 'TAP a play to run it'
    : two
      ? 'UP / DOWN picks a row   -   your three buttons pick the play   -   LEFT / RIGHT turns the page   -   start takes the ★'
      : `UP / DOWN picks a row   -   ${[0, 1, 2].map((i) => badge(0, i)).join('  ')}  runs it   -   LEFT / RIGHT turns the page   -   ${onPad() ? labelFor('start') : 'ENTER'} runs the coach's ★ ${star?.name || ''}`,
  VIEW_W / 2, bottom + 40);
  registerTapZones(zones);
  ctx.restore();
}

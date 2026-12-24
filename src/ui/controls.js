import { VIEW_W, VIEW_H } from '../tuning.js';
import { boldText, roundRect } from '../core/draw.js';
import { registerTapZones, consumeTap } from '../core/touch.js';
import { activePad, allPads, captureNext, capturing, seatOf, legend, onPad } from '../core/input.js';
import {
  ACTIONS, bindingsFor, bindButton, bindKey, extraKeys, resetBindings, buttonName, keyName, padName,
  nameStyle, cycleNames, swapped, toggleSwap,
} from '../core/bindings.js';
import { connectSteamPad, steamPads, steamPadSupported } from '../core/steampad.js';

/**
 * THE CONTROLLER PAGE. The left half is what each button does; the right half is the controller
 * itself, lighting up as you press it, so "does the game even see this button" has an answer.
 */
const NAMES = { auto: 'AUTO', xbox: 'A B X Y', playstation: '✕ ○ □ △' };
const rows = () => [
  { kind: 'steam', label: 'STEAM CONTROLLER', blurb: 'Connect it straight to the game, without Steam' },
  ...ACTIONS.map((a) => ({ kind: 'bind', ...a })),
  { kind: 'names', label: 'BUTTON NAMES', blurb: 'If the letters on screen do not match yours' },
  { kind: 'swap', label: 'SWAP PLAYERS', blurb: 'Two player: trade controllers without getting up' },
  { kind: 'reset', label: 'RESET TO NORMAL', blurb: '' },
];

/** How each answer to "connect" reads. */
const STEAM_SAYS = {
  connected: 'CONNECTED. PRESS A BUTTON AND WATCH IT LIGHT UP',
  refused: 'NOTHING CHOSEN. TRY AGAIN AND PICK IT FROM THE LIST',
  busy: 'SOMETHING ELSE IS USING IT. CLOSE STEAM AND TRY AGAIN',
  unsupported: 'THIS BROWSER CANNOT DO IT. USE CHROME OR EDGE',
};

export const createControlsUI = () => ({ index: 0, waiting: null, note: '', noteT: 0 });

function press(ui, row, dir) {
  if (row.kind === 'steam') connectSteamPad().then((r) => { ui.note = STEAM_SAYS[r]; });
  else if (row.kind === 'names') cycleNames(dir);
  else if (row.kind === 'swap') toggleSwap();
  else if (row.kind === 'reset') { resetBindings(); ui.note = 'BACK TO NORMAL'; }
  else {
    ui.waiting = row.id;
    ui.note = '';
    captureNext((got) => {
      ui.waiting = null;
      if (!got) ui.note = 'NOTHING PRESSED, SO NOTHING CHANGED';
      else if (got.gp) {
        bindButton(got.gp, row.id, got.button);
        ui.note = `${buttonName(got.gp, got.button)} IS NOW ${row.label}`;
      } else if (bindKey(row.id, got.code)) ui.note = `${keyName(got.code)} IS NOW ${row.label}`;
      else ui.note = `${keyName(got.code)} IS USED FOR MOVING OR BY THE BROWSER`;
    });
  }
}

export function updateControlsUI(ui, keys) {
  const list = rows();
  const tap = consumeTap();
  if (ui.waiting) return null;
  if (keys.back) return { type: 'back' };
  if (typeof tap?.id === 'string' && tap.id.startsWith('ctl')) {
    ui.index = Number(tap.id.slice(3));
    press(ui, list[ui.index], 1);
    return null;
  }
  if (keys.up) ui.index = (ui.index + list.length - 1) % list.length;
  if (keys.down) ui.index = (ui.index + 1) % list.length;
  const row = list[ui.index];
  if (keys.confirm) press(ui, row, 1);
  else if ((keys.left || keys.right) && row.kind !== 'bind' && row.kind !== 'reset' && row.kind !== 'steam') press(ui, row, keys.left ? -1 : 1);
  return null;
}

function valueOf(row, gp) {
  if (row.kind === 'steam') return steamPads().length ? 'CONNECTED' : steamPadSupported() ? 'CONNECT ›' : 'NEEDS CHROME';
  if (row.kind === 'names') return NAMES[nameStyle()];
  if (row.kind === 'swap') return swapped() ? 'ON' : 'OFF';
  if (row.kind === 'reset') return '';
  const own = gp ? (bindingsFor(gp)[row.id] || []).map((i) => buttonName(gp, i)) : [];
  return [...own, ...extraKeys(row.id).map(keyName)].join(' or ') || '—';
}

export function drawControlsUI(ctx, ui, backdrop) {
  if (backdrop) backdrop(ctx);
  else {
    ctx.fillStyle = '#080b12';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  const gp = activePad();
  boldText(ctx, 'CONTROLLER', VIEW_W / 2, 62, 36, '#f5c518', 'center');

  const zones = [];
  const x = 50;
  const w = 640;
  rows().forEach((r, i) => {
    const y = 92 + i * 46;
    const on = i === ui.index;
    const hot = ui.waiting && ui.waiting === r.id;
    ctx.fillStyle = hot ? 'rgba(110,84,14,0.97)' : on ? 'rgba(48,70,104,0.96)' : 'rgba(12,17,26,0.88)';
    roundRect(ctx, x, y, w, 41, 7);
    ctx.fill();
    ctx.strokeStyle = on ? '#ffd23f' : 'rgba(140,170,215,0.22)';
    ctx.lineWidth = on ? 3 : 1.5;
    roundRect(ctx, x, y, w, 41, 7);
    ctx.stroke();
    boldText(ctx, r.label, x + 16, y + (r.blurb ? 18 : 26), 15, on ? '#fff' : '#dfe6f0');
    if (r.blurb) {
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(170,188,212,0.75)';
      ctx.textAlign = 'left';
      ctx.fillText(r.blurb, x + 16, y + 33);
    }
    boldText(ctx, hot ? `PRESS A BUTTON…  ${Math.ceil(capturing())}` : valueOf(r, gp), x + w - 16, y + 27, 17, hot ? '#fff' : '#ffd23f', 'right');
    zones.push({ id: `ctl${i}`, x, y, w, h: 41 });
  });

  drawTester(ctx, gp, 720, 92, 510, 544);
  if (ui.note) boldText(ctx, ui.note, VIEW_W / 2, VIEW_H - 48, 15, '#8fd6a0', 'center');
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(190,204,224,0.7)';
  ctx.textAlign = 'center';
  ctx.fillText(ui.waiting ? 'Press the button you want for this' : legend('UP / DOWN to choose   -   ENTER to change   -   BACKSPACE goes back'), VIEW_W / 2, VIEW_H - 24);
  registerTapZones(zones);
}

/** Where each standard button sits on the drawing, in a box 100 wide and 60 tall. */
const SPOTS = [
  [80, 34], [87, 26], [73, 26], [80, 18], [20, 7], [80, 7], [20, -1], [80, -1], [40, 20], [60, 20],
  [34, 42], [66, 42], [20, 18], [20, 34], [13, 26], [27, 26], [50, 30], [50, 13],
  [6, 62], [94, 62], [6, 70], [94, 70],
];

function drawTester(ctx, gp, x, y, w, h) {
  ctx.fillStyle = 'rgba(12,17,26,0.9)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  const line = (t, ty, size = 14, col = 'rgba(200,214,234,0.88)') => {
    ctx.font = `600 ${size}px system-ui, sans-serif`;
    ctx.fillStyle = col;
    ctx.textAlign = 'center';
    ctx.fillText(t, x + w / 2, ty);
  };
  const title = gp ? padName(gp) : 'NO CONTROLLER FOUND YET';
  boldText(ctx, title, x + w / 2, y + 36, 20, gp ? '#8fd6a0' : '#ff9a6b', 'center');
  if (gp) {
    const seat = seatOf(gp.index);
    const n = allPads().length;
    line(`${seat >= 0 ? `PLAYER ${seat + 1}` : 'NOT JOINED'}${n > 1 ? `   ·   ${n} CONTROLLERS SEEN` : ''}   ·   press anything and it lights up`, y + 60, 13);
    const known = gp.mapping === 'standard';
    const S = 4.7;
    const ox = x + (w - 100 * S) / 2;
    const oy = y + 118;
    gp.buttons.forEach((b, i) => {
      const spot = known ? SPOTS[i] : [8 + (i % 9) * 10.5, 4 + Math.floor(i / 9) * 14];
      if (!spot) return;
      const lit = b.pressed || b.value > 0.35;
      const cx = ox + spot[0] * S;
      const cy = oy + spot[1] * S;
      const label = buttonName(gp, i).replace('BUTTON ', '').replace('D-UP', '▲').replace('D-DOWN', '▼').replace('D-LEFT', '◀').replace('D-RIGHT', '▶').replace('L-STICK', 'L3').replace('R-STICK', 'R3');
      const bw = Math.max(30, label.length * 9 + 12);
      ctx.fillStyle = lit ? '#ffd23f' : 'rgba(52,68,96,0.95)';
      roundRect(ctx, cx - bw / 2, cy - 15, bw, 30, 13);
      ctx.fill();
      boldText(ctx, label, cx, cy + 5, 12, lit ? '#1a1405' : '#dfe6f0', 'center');
    });
    [[0, 34], [2, 66]].forEach(([a, sx]) => {
      const cx = ox + sx * S;
      const cy = oy + 55 * S;
      ctx.strokeStyle = 'rgba(140,170,215,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.arc(cx + (gp.axes[a] || 0) * 26, cy + (gp.axes[a + 1] || 0) * 26, 9, 0, Math.PI * 2);
      ctx.fill();
    });
  } else line('Press a button on it. The browser hides it until you do.', y + 64);

  const ty = gp ? y + 446 : y + 130;
  const steam = steamPads().length > 0;
  boldText(ctx, steam ? 'X OPENS A KEYBOARD?' : 'USING A STEAM CONTROLLER?', x + w / 2, ty, 14, '#7fb6ff', 'center');
  (steam ? [
    'That is Steam, not the game. Close Steam while you play:',
    'right-click its icon by the clock and choose Exit Steam.',
  ] : [
    'Click STEAM CONTROLLER on the left, pick it from the list',
    'and press Connect. You only do it once.',
    'Then close Steam, or X will keep opening its keyboard.',
  ]).forEach((t, i) => line(t, ty + 24 + i * 20, 13));
}

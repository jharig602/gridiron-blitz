import { emblem } from './art.js';
import { onPad, labelFor } from '../core/input.js';
import { VIEW_W, VIEW_H } from '../tuning.js';
import { boldText, roundRect } from '../core/draw.js';
import { registerTapZones, consumeTap, isTouchEnabled } from '../core/touch.js';
import { TEAMS, CONFERENCES, DIVISIONS, fullName, divisionName } from '../data/teams.js';
import { isAdult, setAdult, adultLabel } from '../commentary/generator.js';
import { rosterFor } from '../data/roster.js';
import { teamBadge } from './badge.js';
import { drawMark } from '../gl/paint.js';

/**
 * Team select. A grid of all 40 by division, one side at a time, plus RANDOM and BLITZ IT.
 *
 * `BLITZ IT` randomises both teams and kicks off immediately — that is the default path, and
 * what keeps the game inside pillar 3 ("launch to first snap under 15 seconds"). Picking your
 * own teams is the deliberate slower option, never the thing standing between you and a game.
 */

/** A column for every division, the Iron ones on the left. `ORDER` is team indices, row by row. */
const COLUMNS = CONFERENCES.flatMap((_, conf) => DIVISIONS.map((div) =>
  TEAMS.flatMap((t, i) => (t.conf === conf && t.div === div ? [i] : [])).sort((a, b) => (TEAMS[a].city < TEAMS[b].city ? -1 : 1))));
const COLS = COLUMNS.length;
const ROWS = 4;
const ORDER = Array.from({ length: COLS * ROWS }, (_, n) => COLUMNS[n % COLS][Math.floor(n / COLS)]);
const CELL_W = 113;
const CELL_H = 80;
const GAP = 6;
/** Air between the two conferences. */
const SPLIT = 22;
const GRID_W = COLS * CELL_W + (COLS - 1) * GAP + SPLIT;
const GRID_X = (VIEW_W - GRID_W) / 2;
const GRID_Y = 194;

export function createSelectState() {
  // 'solo' | 'versus' | 'coop'. Versus puts a player on each team; co-op puts both on one.
  // `extra`: teams from outside the league that this player has earned. See data/ghosts.js.
  return { side: 0, cursor: 0, extra: [], picks: [0, 1], done: false, mode: 'solo' };
}

const columnX = (c) => GRID_X + c * (CELL_W + GAP) + (c >= COLS / 2 ? SPLIT : 0);
function cellRect(i) {
  const at = ORDER.indexOf(i);
  const c = at % COLS;
  const r = Math.floor(at / COLS);
  return { x: columnX(c), y: GRID_Y + r * (CELL_H + GAP), w: CELL_W, h: CELL_H };
}

const BTN_RANDOM = { x: VIEW_W / 2 - 250, y: GRID_Y + ROWS * (CELL_H + GAP) + 36, w: 230, h: 56 };
const BTN_BLITZ = { x: VIEW_W / 2 + 20, y: GRID_Y + ROWS * (CELL_H + GAP) + 36, w: 230, h: 56 };
const BTN_ADULT = { x: VIEW_W / 2 + 6, y: GRID_Y + ROWS * (CELL_H + GAP) + 98, w: 290, h: 38 };
const BTN_PLAYERS = { x: VIEW_W / 2 - 296, y: GRID_Y + ROWS * (CELL_H + GAP) + 98, w: 290, h: 38 };

/**
 * Returns an action when the screen is finished with:
 *   { type: 'start' }  both teams chosen
 *   { type: 'blitz' }  random both and go
 *
 * `keys2` is player two's pad. In two-player the away grid is driven by it rather than by player
 * one, so each person picks their own team on their own controller — which is the whole point.
 */
export function updateTeamSelect(sel, pad, keys, rand, keys2) {
  // Player two only ever drives the second grid; the mode toggle and BLITZ IT stay with player one.
  // Only VERSUS hands the away grid to player two — in co-op the pair share one team, so the
  // second grid is picking their opponent and stays on player one's pad.
  const k = sel.mode === 'versus' && sel.side === 1 && keys2 ? keys2 : keys;

  // --- pointer / touch
  const tap = consumeTap();
  if (tap && typeof tap.id === 'string') {
    if (tap.id === 'random') {
      sel.picks[sel.side] = Math.floor(rand() * TEAMS.length);
      return advance(sel);
    }
    if (tap.id === 'blitz') return { type: 'blitz' };
    if (tap.id === 'adult') { setAdult(); return null; }
    if (tap.id === 'players') { cycleMode(sel); return null; }
    if (tap.id.startsWith('t')) {
      sel.cursor = Number(tap.id.slice(1));
      sel.picks[sel.side] = sel.cursor;
      return advance(sel);
    }
  }

  // --- keyboard / stick
  const step = (k.left ? -1 : 0) + (k.right ? 1 : 0) + (k.up ? -COLS : 0) + (k.down ? COLS : 0);
  if (step) sel.cursor = move(sel, k, step);

  if (keys.players) { cycleMode(sel); return null; }
  if (k.random) {
    sel.picks[sel.side] = Math.floor(rand() * TEAMS.length);
    return advance(sel);
  }
  if (keys.blitz) return { type: 'blitz' };
  // M is not read here: it is a hotkey everywhere, and reading it twice flipped it straight back.
  if (k.confirm) {
    sel.picks[sel.side] = sel.cursor;
    return advance(sel);
  }
  return null;
}

/** The old clubs are a fifth row, under the grid, either side of the buttons. */
function move(sel, k, step) {
  const { extra } = sel;
  if (sel.cursor < 0) {
    const at = extra.indexOf(sel.cursor);
    if (k.left || k.right) return extra[(at + (k.right ? 1 : -1) + extra.length) % extra.length];
    return ORDER[(k.up ? (ROWS - 1) * COLS : 0) + Math.min(COLS - 1, at)];
  }
  const at = ORDER.indexOf(sel.cursor);
  const row = Math.floor(at / COLS);
  if (extra.length && ((k.down && row === ROWS - 1) || (k.up && !row))) return extra[Math.min(extra.length - 1, at % COLS)];
  return ORDER[(at + step + ORDER.length) % ORDER.length];
}
const ghostRect = (n) => ({ x: n < 3 ? 40 + n * 100 : VIEW_W - 40 - 96 - (5 - n) * 100, y: GRID_Y + ROWS * (CELL_H + GAP) + 36, w: 96, h: 62 });

function advance(sel) {
  if (sel.side === 0) {
    sel.side = 1;
    // Never open the away grid on the team that was just taken.
    if (sel.cursor === sel.picks[0]) sel.cursor = sel.cursor < 0 ? ORDER[0] : ORDER[(ORDER.indexOf(sel.cursor) + 1) % ORDER.length];
    return null;
  }
  // Can't play yourself.
  if (sel.picks[1] === sel.picks[0]) sel.picks[1] = sel.picks[0] < 0 ? 0 : (sel.picks[1] + 1) % TEAMS.length;
  sel.done = true;
  return { type: 'start' };
}

// Small profile helmet with the same logo as the field, visor and open cage.
function helmet(ctx, i, x, y, facing) {
  const t = TEAMS[i];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  const shell = new Path2D('M-41 32 Q-64 -9 -36 -36 Q-17 -54 15 -45 Q49 -37 50 -4 L23 2 L16 24 L-2 39 Z');
  const paint = ctx.createLinearGradient(-10, -48, 0, 34);
  paint.addColorStop(0, '#f1f6ff');
  paint.addColorStop(0.12, t.color);
  paint.addColorStop(0.57, t.endzone);
  paint.addColorStop(1, t.dark);
  ctx.fillStyle = paint;
  ctx.strokeStyle = '#eff7ff';
  ctx.lineWidth = 3;
  ctx.fill(shell);
  ctx.stroke(shell);
  ctx.fillStyle = t.accent;
  ctx.fill(new Path2D('M-7 -46 Q24 -46 40 -5 L48 -6 Q35 -46 -7 -46'));
  ctx.strokeStyle = '#bdcfe0';
  ctx.lineCap = 'round';
  ctx.lineWidth = 4;
  ctx.stroke(new Path2D('M13 17 L57 16 L63 35 L38 39 L12 17 M27 17 L38 39 M46 17 L51 37 M49 16 L46 0'));
  ctx.scale(facing, 1);
  drawMark(ctx, i, -12 * facing, -4, 26, t.accent, t.color);
  ctx.restore();
}

export function drawTeamSelect(ctx, sel, time, career = false, run = false) {
  const cur = TEAMS[sel.cursor];
  const wash = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  wash.addColorStop(0, cur.endzone);
  wash.addColorStop(0.27, '#0f203b');
  wash.addColorStop(0.77, '#08152c');
  wash.addColorStop(1, '#040b17');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.transform(1, 0, -0.36, 1, 0, 0);
  ctx.fillStyle = '#05112642';
  for (let x = 0; x < 1400; x += 58) ctx.fillRect(x, 0, 24, 140);
  ctx.restore();
  const picking = career ? 'PICK YOUR FRANCHISE' : run ? 'WHO IS RUNNING THE GAUNTLET?'
    : (sel.mode === 'versus' ? 'PLAYER ' + (sel.side + 1) + '  /  ' : '') + (sel.side ? 'PICK YOUR OPPONENT' : 'PICK YOUR TEAM');
  const locked = sel.side ? sel.picks[0] : sel.cursor;
  helmet(ctx, locked, 265, 75, 1);
  teamBadge(ctx, sel.cursor, 1015, 75, 45);
  boldText(ctx, picking, 640, 41, 22, '#ffcf28', 'center');
  ctx.save();
  ctx.font = 'italic 900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(fullName(cur).toUpperCase(), 640, 92, 595);
  ctx.restore();
  if (sel.side) {
    boldText(ctx, (sel.mode === 'versus' ? 'P1' : 'YOU') + '  /  ' + fullName(TEAMS[locked]).toUpperCase(), 640, 124, 17, '#d6eaff', 'center');
  }

  const zones = [];
  COLUMNS.forEach((_, c) => {
    const x = columnX(c);
    boldText(ctx, DIVISIONS[c % DIVISIONS.length].toUpperCase(), x + CELL_W / 2, GRID_Y - 9, 12, 'rgba(176,194,220,0.85)', 'center');
    if (c % DIVISIONS.length === 0) boldText(ctx, `${CONFERENCES[c / DIVISIONS.length].toUpperCase()} CONFERENCE`, x + 2, GRID_Y - 28, 15, '#f5c518');
  });
  TEAMS.forEach((t, i) => {
    const r = cellRect(i);
    const selected = i === sel.cursor;
    const taken = sel.side === 1 && i === sel.picks[0];

    ctx.globalAlpha = taken ? 0.32 : 1;
    ctx.save();
    roundRect(ctx, r.x, r.y, r.w, r.h, 4);
    ctx.fillStyle = t.endzone;
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = t.color;
    ctx.beginPath();
    ctx.moveTo(r.x, r.y);
    ctx.lineTo(r.x + 76, r.y);
    ctx.lineTo(r.x + 47, r.y + 55);
    ctx.lineTo(r.x, r.y + 55);
    ctx.fill();
    const shade = ctx.createLinearGradient(0, r.y, 0, r.y + 61);
    shade.addColorStop(0, '#020b2250');
    shade.addColorStop(1, '#01071ac9');
    ctx.fillStyle = shade;
    ctx.fillRect(r.x, r.y, r.w, 61);
    ctx.fillStyle = selected ? '#ffd133' : '#030a18fa';
    ctx.fillRect(r.x, r.y + 60, r.w, 20);
    teamBadge(ctx, i, r.x + r.w / 2, r.y + 30, 21.5);
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillStyle = selected ? '#061125' : '#deebff';
    ctx.textAlign = 'center';
    ctx.fillText(t.name.toUpperCase(), r.x + r.w / 2, r.y + r.h - 5, r.w - 9);
    ctx.restore();
    ctx.strokeStyle = selected ? '#ffd133' : '#b0d4ff42';
    ctx.lineWidth = selected ? 4 : 1;
    roundRect(ctx, r.x, r.y, r.w, r.h, 4);
    ctx.stroke();
    ctx.globalAlpha = 1;

    if (!taken) zones.push({ id: `t${i}`, x: r.x, y: r.y, w: r.w, h: r.h });
  });

  sel.extra.forEach((i, n) => {
    const t = TEAMS[i];
    const r = ghostRect(n);
    const on = i === sel.cursor;
    const taken = sel.side === 1 && i === sel.picks[0];
    ctx.globalAlpha = taken ? 0.32 : 1;
    ctx.fillStyle = t.color;
    roundRect(ctx, r.x, r.y, r.w, r.h, 7);
    ctx.fill();
    ctx.strokeStyle = on ? '#ffd23f' : 'rgba(0,0,0,0.55)';
    ctx.lineWidth = on ? 4 : 2;
    ctx.stroke();
    teamBadge(ctx, i, r.x + 24, r.y + 24, 13);
    boldText(ctx, t.abbr, r.x + 66, r.y + 31, 17, t.accent, 'center');
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.textAlign = 'center';
    ctx.fillText(t.name.toUpperCase(), r.x + r.w / 2, r.y + r.h - 6);
    ctx.globalAlpha = 1;
    if (!taken) zones.push({ id: `t${i}`, ...r });
  });

  // Selected team's full name, its overall, and the star it is built around — so picking a team
  // is an informed choice rather than picking a colour.
  const baseY = GRID_Y + ROWS * (CELL_H + GAP) + 22;
  boldText(ctx, cur.city.toUpperCase() + '  /  ' + cur.bias, VIEW_W / 2, baseY, 19, '#e5f0ff', 'center');

  // Flanking the name on the SAME baseline — the row below is where the buttons live.
  const roster = rosterFor(sel.cursor);
  const star = roster.players.find((p) => p.star)
    || roster.players.slice().sort((a, b) => b.overall - a.overall)[0];
  const ovrColor = roster.overall >= 82 ? '#8fd6a0' : roster.overall <= 73 ? '#ff8a6b' : '#dfe6f0';
  boldText(ctx, `EST. ${cur.est}  ·  ${cur.folded ? `FOLDED ${cur.folded}` : cur.div ? divisionName(cur).toUpperCase() : 'ALL TIME'}  ·  OVR ${roster.overall}`, VIEW_W / 2 - 230, baseY, 16, ovrColor, 'right');
  if (star) {
    boldText(ctx, `★ ${star.role} ${star.name.last.toUpperCase()} ${star.overall}`,
      VIEW_W / 2 + 230, baseY, 19, '#ffd23f', 'left');
  }

  drawButton(ctx, BTN_RANDOM, 'RANDOM', '#7fb6ff', time);
  drawButton(ctx, BTN_BLITZ, 'BLITZ IT', '#ffd23f', time, true);
  zones.push({ id: 'random', ...BTN_RANDOM });
  zones.push({ id: 'blitz', ...BTN_BLITZ });

  // Adult commentary toggle. Shown here because it is a choice you make before a game, not
  // something to discover by accident mid-play, and it persists between sessions.
  const on = isAdult();
  ctx.fillStyle = 'rgba(12,17,26,0.9)';
  roundRect(ctx, BTN_ADULT.x, BTN_ADULT.y, BTN_ADULT.w, BTN_ADULT.h, 8);
  ctx.fill();
  ctx.strokeStyle = on ? '#ff7a45' : 'rgba(140,170,215,0.35)';
  ctx.lineWidth = on ? 3 : 2;
  roundRect(ctx, BTN_ADULT.x, BTN_ADULT.y, BTN_ADULT.w, BTN_ADULT.h, 8);
  ctx.stroke();
  boldText(ctx, on ? `ADULT COMMENTARY: ${adultLabel()}` : 'ADULT COMMENTARY: OFF',
    BTN_ADULT.x + BTN_ADULT.w / 2, BTN_ADULT.y + 25, 16,
    on ? '#ff7a45' : 'rgba(160,180,205,0.7)', 'center');
  zones.push({ id: 'adult', ...BTN_ADULT });

  // How many people are playing, and on whose side. One button cycling three states, because
  // three separate buttons for one choice is a menu and this game's third pillar is about menus.
  const mode = sel.mode || 'solo';
  const modeOn = mode !== 'solo';
  const modeColour = mode === 'coop' ? '#7fb6ff' : mode === 'versus' ? '#8fd6a0' : 'rgba(160,180,205,0.7)';
  ctx.fillStyle = 'rgba(12,17,26,0.9)';
  roundRect(ctx, BTN_PLAYERS.x, BTN_PLAYERS.y, BTN_PLAYERS.w, BTN_PLAYERS.h, 8);
  ctx.fill();
  ctx.strokeStyle = modeOn ? modeColour : 'rgba(140,170,215,0.35)';
  ctx.lineWidth = modeOn ? 3 : 2;
  roundRect(ctx, BTN_PLAYERS.x, BTN_PLAYERS.y, BTN_PLAYERS.w, BTN_PLAYERS.h, 8);
  ctx.stroke();
  boldText(ctx, MODE_LABEL[mode], BTN_PLAYERS.x + BTN_PLAYERS.w / 2, BTN_PLAYERS.y + 25, 15,
    modeColour, 'center');
  if (MODE_BLURB[mode]) {
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(160,180,205,0.65)';
    ctx.textAlign = 'center';
    ctx.fillText(MODE_BLURB[mode], BTN_PLAYERS.x + BTN_PLAYERS.w / 2, BTN_PLAYERS.y + 52);
  }
  zones.push({ id: 'players', ...BTN_PLAYERS });

  registerTapZones(zones);

  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(190,204,224,0.7)';
  ctx.textAlign = 'center';
  ctx.fillText(
    isTouchEnabled()
      ? 'TAP a team to pick   -   BLITZ IT randomises both and kicks off'
      : onPad() ? `STICK move   ${labelFor('ok')} pick   ${labelFor('back')} back   ${labelFor('start')} how many players`
        : 'ARROWS move   ENTER pick   R random   B blitz it   M adult commentary   P players',
    VIEW_W / 2,
    VIEW_H - 26
  );
}

function drawButton(ctx, r, label, color, time, pulse = false) {
  const glow = pulse ? 0.5 + 0.5 * Math.sin(time * 4) : 1;
  ctx.fillStyle = pulse ? '#ffce24' : '#113261';
  roundRect(ctx, r.x, r.y, r.w, r.h, 4);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.globalAlpha = pulse ? 0.55 + glow * 0.45 : 1;
  ctx.lineWidth = 3;
  roundRect(ctx, r.x, r.y, r.w, r.h, 4);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = pulse ? '#071228' : '#fff';
  ctx.font = 'italic 900 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, r.x + r.w / 2 + 21, r.y + r.h / 2 + 9);
  if (pulse) emblem(ctx, 47, r.x + 38, r.y + 28, 27);
  else {
    ctx.save();
    ctx.translate(r.x + 38, r.y + 27);
    ctx.rotate(-0.23);
    ctx.fillRect(-14, -14, 28, 28);
    ctx.fillStyle = '#113261';
    for (const d of [-8, 0, 8]) ctx.fillRect(d - 2, d - 2, 5, 5);
    ctx.restore();
  }
}

/** SOLO -> VERSUS -> CO-OP -> SOLO. One button, because three buttons for one choice is a menu. */
export function cycleMode(sel) {
  // Nobody is against you in the gauntlet but the gauntlet.
  sel.mode = sel.run ? (sel.mode === 'solo' ? 'coop' : 'solo') : sel.mode === 'solo' ? 'versus' : sel.mode === 'versus' ? 'coop' : 'solo';
}

export const MODE_LABEL = {
  solo: '1 PLAYER  -  VS CPU',
  versus: '2 PLAYER  -  HEAD TO HEAD',
  coop: '2 PLAYER  -  SAME TEAM',
};

export const MODE_BLURB = {
  solo: '',
  versus: 'One of you on each team',
  coop: 'Both of you on the same team, against the CPU',
};

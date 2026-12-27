import { modeArt } from './art.js';
import { setCrowdVolume } from '../core/audio.js';
import { VIEW_W, VIEW_H } from '../tuning.js';
import { boldText, roundRect } from '../core/draw.js';
import { registerTapZones, consumeTap } from '../core/touch.js';
import { legend } from '../core/input.js';
import { isFullscreen, toggleFullscreen } from '../core/fullscreen.js';
import {
  DIFFICULTIES, QUARTER_LENGTHS, MUTATORS, ASSIST, getSettings,
  cycleDifficulty, cycleQuarterLength, cycleAssist, toggleMutator, mutatorOn,
  announcersOn, toggleAnnouncers, catchUpOn, toggleCatchUp, INJURIES, cycleInjuries,
  tipsOn, toggleTips, CREW_CHOICES, cycleCrew, LIGHTS, SKIES, cycleSky, CROWD_LEVELS, cycleCrowd, crowdVolume, cycleLights, naturalAvailable, naturalResting, toggleNatural, voiceChoices, voiceAt, cycleVoice,
} from '../game/settings.js';
import { adultLevel, setAdultLevel, adultSetting, BAR_NIGHT } from '../commentary/generator.js';
import { SALT_MAX, saltWord } from '../data/salt.js';
import { forgetTips } from './tips.js';
import { graphicsMode, graphicsAvailable, cycleGraphics, GRAPHICS_LABEL } from '../gl/index.js';

/**
 * The settings screen.
 *
 * Lives in `ui/` because it is the one place that has to touch BOTH `game/settings.js` and
 * `commentary/generator.js` — `game/` may never import from `commentary/`, so the screen is where
 * a rule setting and a commentary preference are allowed to sit next to each other.
 *
 * Reachable from the mode menu and from pause, so it works before a game and during one. Changes
 * that can apply immediately do; QUARTER LENGTH cannot change a clock that is already running, and
 * the screen says so rather than pretending.
 */

/** Every row, in order. `kind` decides how the row is drawn and what a press does to it. */
function rows() {
  const s = getSettings();
  const out = [
    { kind: 'head', label: 'PRESENTATION' },
    {
      kind: 'toggle', id: 'announcers', label: 'ANNOUNCERS',
      value: announcersOn() ? 'ON' : 'MUTED', on: announcersOn(),
      blurb: 'The two in the booth, out loud',
    },
    {
      kind: 'cycle', id: 'crew', label: 'BROADCAST CREW',
      value: CREW_CHOICES.find((c) => c.id === s.crew)?.name || '', blurb: CREW_CHOICES.find((c) => c.id === s.crew)?.blurb || '',
    },
    // Only where the browser has them.
    ...(naturalAvailable() ? [{
      kind: 'toggle', id: 'natural', label: 'NATURAL VOICES',
      value: naturalResting() ? 'RETRYING' : s.natural ? 'ON' : 'OFF', on: s.natural,
      blurb: 'Much more lifelike. Your browser sends each line to Microsoft to be spoken',
    }] : []),
    // Nobody but the player can hear which of a machine's voices is the good one.
    ...(voiceChoices().length > 1 ? [['pbp', 'PLAY-BY-PLAY VOICE'], ['color', 'PARTNER VOICE']].map(([seat, label]) => ({
      kind: 'cycle', id: `voice-${seat}`, label,
      value: voiceChoices()[voiceAt(seat)]?.name.toUpperCase().slice(0, 26) || 'AUTO',
      blurb: `${voiceChoices().length} on this device. Each one says hello as you pick it`,
    })) : []),
    {
      kind: 'slider', id: 'adult', label: 'ADULT COMMENTARY',
      value: adultSetting() ? String(adultLevel()) : 'OFF', at: adultLevel(), max: SALT_MAX,
      blurb: adultSetting() === BAR_NIGHT ? 'Climbing by itself' : saltWord(adultLevel()),
    },
    {
      kind: 'toggle', id: 'barnight', label: 'BAR NIGHT',
      value: adultSetting() === BAR_NIGHT ? 'ON' : 'OFF', on: adultSetting() === BAR_NIGHT,
      blurb: 'They start the game polite and finish it at 10',
    },
    {
      kind: 'cycle', id: 'lights', label: 'KICKOFF TIME',
      value: LIGHTS.find((c) => c.id === s.lights)?.name || '', blurb: LIGHTS.find((c) => c.id === s.lights)?.blurb || '',
    },
    {
      kind: 'cycle', id: 'sky', label: 'WEATHER',
      value: SKIES.find((c) => c.id === s.sky)?.name || '', blurb: SKIES.find((c) => c.id === s.sky)?.blurb || '',
    },
    {
      kind: 'cycle', id: 'crowd', label: 'CROWD',
      value: CROWD_LEVELS.find((c) => c.id === s.crowd)?.name || '', blurb: CROWD_LEVELS.find((c) => c.id === s.crowd)?.blurb || '',
    },
    {
      kind: 'cycle', id: 'graphics', label: 'GRAPHICS',
      value: graphicsAvailable() ? GRAPHICS_LABEL[graphicsMode()] : 'CLASSIC 2D',
      blurb: graphicsAvailable() ? 'Drop to LOW if it ever feels slow' : 'This browser has no 3D, so it is 2D',
    },
    { kind: 'head', label: 'SCREEN AND CONTROLLER' },
    {
      kind: 'toggle', id: 'fullscreen', label: 'FULL SCREEN',
      value: isFullscreen() ? 'ON' : 'OFF', on: isFullscreen(),
      blurb: 'F does this from anywhere',
    },
    { kind: 'link', id: 'controls', label: 'CONTROLLER', value: 'SET UP ›', blurb: 'Test your buttons and change what they do' },
    {
      kind: 'toggle', id: 'tips', label: 'TIPS',
      value: tipsOn() ? 'ON' : 'OFF', on: tipsOn(),
      blurb: 'A word of advice the first few times. Off and on again starts them over',
    },
    { kind: 'head', label: 'THE GAME' },
    {
      kind: 'cycle', id: 'assist', label: 'AUTOPLAY',
      value: ASSIST.find((a) => a.id === s.assist)?.name || 'OFF',
      blurb: ASSIST.find((a) => a.id === s.assist)?.blurb || '',
    },
    {
      kind: 'cycle', id: 'difficulty', label: 'DIFFICULTY',
      value: DIFFICULTIES.find((d) => d.id === s.difficulty)?.name || 'PRO',
      blurb: DIFFICULTIES.find((d) => d.id === s.difficulty)?.blurb || '',
    },
    {
      kind: 'cycle', id: 'quarter', label: 'QUARTER LENGTH',
      value: `${Math.round(s.quarterLength / 60)}:00`,
      blurb: 'Takes effect at the start of the next game',
    },
    {
      kind: 'toggle', id: 'catchup', label: 'CATCH-UP',
      value: catchUpOn() ? 'ON' : 'OFF', on: catchUpOn(),
      blurb: 'Whoever is behind gets a little faster. Nobody is ever out of it',
    },
    {
      kind: 'cycle', id: 'injuries', label: 'INJURIES',
      value: INJURIES.find((x) => x.id === s.injuries)?.name || 'ON',
      blurb: INJURIES.find((x) => x.id === s.injuries)?.blurb || '',
    },
    { kind: 'head', label: 'FUN MODES' },
    ...MUTATORS.map((m) => ({
      kind: 'toggle', id: m.id, label: m.name,
      value: mutatorOn(m.id) ? 'ON' : 'OFF', on: mutatorOn(m.id), blurb: m.blurb,
    })),
  ];
  return out;
}

export function createSettingsUI() {
  return { index: 1, from: 'mode' };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Rows a cursor is allowed to land on — the headings are not selectable. */
const pickable = (list) => list.map((r, i) => (r.kind === 'head' ? -1 : i)).filter((i) => i >= 0);

function step(ui, dir) {
  const list = rows();
  const picks = pickable(list);
  const at = picks.indexOf(ui.index);
  ui.index = picks[(at + dir + picks.length) % picks.length];
}

/** Returns `{ type: 'back' }` when the player is done. */
export function updateSettingsUI(ui, keys) {
  const list = rows();
  if (!pickable(list).includes(ui.index)) ui.index = pickable(list)[0];

  const tap = consumeTap();
  if (tap && typeof tap.id === 'string') {
    if (tap.id === 'settings-back') return { type: 'back' };
    if (tap.id.startsWith('salt')) {
      ui.index = list.findIndex((r) => r.id === 'adult');
      setAdultLevel(Number(tap.id.slice(4)));
      return null;
    }
    if (tap.id.startsWith('opt')) {
      ui.index = Number(tap.id.slice(3));
      if (list[ui.index].id === 'controls') return { type: 'controls' };
      apply(list[ui.index], 1);
      return null;
    }
  }

  if (keys.up) step(ui, -1);
  if (keys.down) step(ui, 1);
  if (keys.back) return { type: 'back' };

  const row = list[ui.index];
  if (row.id === 'controls') return keys.right || keys.confirm ? { type: 'controls' } : null;
  // ENTER on a slider at the top starts it again, so one button can reach every level.
  if (row.kind === 'slider' && keys.confirm && !keys.right && row.at === row.max) setAdultLevel(0);
  else if (keys.left) apply(row, -1);
  else if (keys.right || keys.confirm) apply(row, 1);
  return null;
}

/** One press against one row. Toggles flip; cycles step in the direction given. */
function apply(row, dir) {
  if (!row) return;
  if (row.id === 'announcers') toggleAnnouncers();
  else if (row.id === 'adult') setAdultLevel(clamp(adultLevel() + dir, 0, SALT_MAX));
  else if (row.id === 'barnight') setAdultLevel(adultSetting() === BAR_NIGHT ? 0 : BAR_NIGHT);
  else if (row.id === 'difficulty') cycleDifficulty(dir);
  else if (row.id === 'assist') cycleAssist(dir);
  else if (row.id === 'quarter') cycleQuarterLength(dir);
  else if (row.id === 'injuries') cycleInjuries(dir);
  else if (row.id === 'graphics') cycleGraphics(dir);
  else if (row.id === 'catchup') toggleCatchUp();
  else if (row.id === 'tips') { if (toggleTips()) forgetTips(); } else if (row.id === 'crew') cycleCrew(dir);
  else if (row.id === 'lights') cycleLights(dir);
  else if (row.id === 'sky') cycleSky(dir);
  else if (row.id === 'crowd') { cycleCrowd(dir); setCrowdVolume(crowdVolume()); }
  else if (row.id === 'natural') toggleNatural();
  else if (row.id.startsWith('voice-')) cycleVoice(row.id.slice(6), dir);
  else if (row.id === 'fullscreen') toggleFullscreen();
  else if (row.kind === 'toggle') toggleMutator(row.id);
}

const ROW_H = 40;
const GAP = 4;

/** Ten notches, warming from yellow to red. Click one, or press left and right. */
function drawSlider(ctx, r, x, y, zones) {
  const w = 21;
  for (let n = 1; n <= r.max; n++) {
    const h = 8 + n * 1.4;
    ctx.fillStyle = n <= r.at ? `hsl(${52 - n * 5}, 96%, 58%)` : 'rgba(120,145,185,0.28)';
    roundRect(ctx, x + (n - 1) * w, y + 22 - h, w - 4, h, 3);
    ctx.fill();
    zones.push({ id: `salt${n}`, x: x + (n - 1) * w, y: y - 10, w, h: ROW_H });
  }
  zones.push({ id: 'salt0', x: x - 40, y: y - 10, w: 40, h: ROW_H });
}

export function drawSettingsUI(ctx, ui, backdrop) {
  if (backdrop) backdrop(ctx);
  else {
    ctx.fillStyle = '#080b12';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  modeArt(ctx, 5, 0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#040d21cc';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  boldText(ctx, 'SETTINGS', VIEW_W / 2, 56, 38, '#ffda39', 'center');

  const list = rows();
  const zones = [];
  // Two columns, because eleven rows down one side of a 16:9 screen is a very long thin list.
  const colW = 540;
  const x0 = (VIEW_W - colW * 2 - 40) / 2;
  const split = list.findIndex((r) => r.label === 'THE GAME');

  // However many rows this browser has, the longer column still ends above the line at the bottom.
  const TOP = 78;
  const fit = (from, to) => { const heads = list.slice(from, to).filter((r) => r.kind === 'head').length; return (VIEW_H - 60 - TOP - heads * 28) / (to - from - heads); };
  const pitch = Math.min(ROW_H + GAP, fit(0, split), fit(split, list.length));
  const rowH = pitch - GAP;
  const up = (ROW_H - rowH) / 2;

  const drawColumn = (from, to, x) => {
    let y = TOP;
    for (let i = from; i < to; i++) {
      const r = list[i];
      if (r.kind === 'head') {
        boldText(ctx, r.label, x, y + 12, 14, '#84dbff');
        ctx.fillStyle = 'rgba(140,170,215,0.22)';
        ctx.fillRect(x, y + 19, colW, 1);
        y += 28;
        continue;
      }
      const on = i === ui.index;
      ctx.fillStyle = on ? '#174892' : '#0a1933f2';
      roundRect(ctx, x, y, colW, rowH, 4);
      ctx.fill();
      ctx.strokeStyle = on ? '#ffd23f' : 'rgba(140,170,215,0.22)';
      ctx.lineWidth = on ? 3 : 2;
      roundRect(ctx, x, y, colW, rowH, 4);
      ctx.stroke();

      boldText(ctx, r.label, x + 18, y + 19 - up, 15, on ? '#fff' : '#dfe6f0');
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillStyle = '#b7cce3';
      ctx.textAlign = 'left';
      ctx.fillText(r.blurb || '', x + 18, y + 34 - up, r.kind === 'slider' ? 216 : 320);

      const valueColour = r.kind === 'toggle'
        ? (r.on ? '#8fd6a0' : 'rgba(150,168,195,0.6)')
        : r.kind === 'slider' && !r.at ? 'rgba(150,168,195,0.6)' : '#ffd23f';
      boldText(ctx, r.value, x + colW - 18, y + 28 - up, 19, valueColour, 'right');
      // A cycle row says which way it moves; a toggle does not need telling.
      if (r.kind === 'cycle' && on) {
        const wide = ctx.measureText ? (ctx.font = '900 19px "Arial Black", Impact, sans-serif', ctx.measureText(r.value).width) : 90;
        boldText(ctx, '‹', x + colW - 30 - wide, y + 28 - up, 18, 'rgba(200,215,235,0.6)', 'center');
        boldText(ctx, '›', x + colW - 6, y + 28 - up, 18, 'rgba(200,215,235,0.6)', 'center');
      }
      if (r.kind === 'slider') {
        drawSlider(ctx, r, x + colW - 292, y + 10 - up, zones);
        y += pitch;
        continue;
      }
      zones.push({ id: `opt${i}`, x, y, w: colW, h: rowH });
      y += pitch;
    }
  };

  drawColumn(0, split, x0);
  drawColumn(split, list.length, x0 + colW + 40);

  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(190,204,224,0.65)';
  ctx.textAlign = 'center';
  ctx.fillText(legend('UP / DOWN to choose   -   LEFT / RIGHT or ENTER to change   -   BACKSPACE goes back'),
    VIEW_W / 2, VIEW_H - 34);
  zones.push({ id: 'settings-back', x: VIEW_W / 2 - 140, y: VIEW_H - 56, w: 280, h: 28 });
  registerTapZones(zones);
}

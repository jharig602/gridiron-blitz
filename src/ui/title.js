import { modeArt } from './art.js';
import { VIEW_W, VIEW_H, FIELD } from '../tuning.js';
import { teamBadge } from './badge.js';
import { legend } from '../core/input.js';
import { registerTapZones, consumeTap, isTouchEnabled } from '../core/touch.js';
import { TEAMS as ALL_TEAMS, fullName } from '../data/teams.js';

// Keep the live matchup reel running, including the stadium fallback if the poster is unavailable.
const cover = typeof Image === 'undefined' ? null : new Image();
if (cover) cover.src = new URL('../cover.webp', import.meta.url).href;
const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

const CYCLE = 5.2; // seconds a matchup stays up before the attract reel moves on

export function createTitleState() {
  return {
    t: 0,
    cycleT: 0,
    // Where the camera sweeps between. Kept inside the field so the endzone paint is always in
    // frame at one end or the other.
    camY: 12,
    dir: 1,
    pair: [0, 1],
    started: false,
  };
}

/**
 * Advance the attract loop. Returns `{ type: 'start' }` once the player asks to play.
 *
 * `keys.confirm` is any of the confirm bindings; ANY key or tap starts the game, because a title
 * screen that requires the correct key is a title screen people stare at.
 */
export function updateTitle(title, dt, keys, rand, state, applyPair) {
  title.t += dt;
  title.cycleT += dt;

  // A slow sweep down the field and back, so the shot is never static.
  title.camY += title.dir * dt * 5.5;
  if (title.camY > 88) { title.camY = 88; title.dir = -1; }
  if (title.camY < 12) { title.camY = 12; title.dir = 1; }

  if (title.cycleT >= CYCLE) {
    title.cycleT = 0;
    const a = Math.floor(rand() * ALL_TEAMS.length);
    let b = Math.floor(rand() * ALL_TEAMS.length);
    if (b === a) b = (b + 1) % ALL_TEAMS.length;
    title.pair = [a, b];
    // Through the real matchup setter, so the bowl, the endzone paint and the crowd all recolour
    // the way they do in a game. title.js owns no team state of its own.
    applyPair(a, b);
  }

  // Point the real camera at the real field. `snapTo` would fight the sweep, so the position is
  // written directly — nothing is being followed here.
  state.cam.x = FIELD.WIDTH / 2;
  state.cam.y = title.camY;

  const tap = consumeTap();
  if (tap || keys.confirm || keys.any) return { type: 'start' };
  return null;
}

// Custom block lettering. The inner cuts are holes in the same path.
const glyphs = {
  G: 'M12 0H58L70 12V32H48V20H22V80H48V62H35V44H70V88L58 100H12L0 88V12Z',
  R: 'M0 0H58L70 12V51L58 63L73 100H48L34 65H23V100H0Z M23 20H47V45H23Z',
  I: 'M0 0H27V100H0Z',
  D: 'M0 0H53L70 17V83L53 100H0Z M23 20H42L47 25V75L42 80H23Z',
  O: 'M12 0H58L70 12V88L58 100H12L0 88V12Z M23 20H47V80H23Z',
  N: 'M0 0H23L49 54V0H70V100H47L21 46V100H0Z',
  B: 'M0 0H58L70 12V40L60 49L71 58V88L59 100H0Z M23 19H47V40H23Z M23 59H47V81H23Z',
  L: 'M0 0H24V79H61V100H0Z',
  T: 'M0 0H70V21H47V100H23V21H0Z',
  Z: 'M0 0H70V19L29 79H71V100H-2V81L40 21H0Z',
};
let logo;
function wordmark(ctx, x, y, scale) {
  if (!logo) {
    logo = document.createElement('canvas');
    logo.width = 1220;
    logo.height = 652;
    const c = logo.getContext('2d');
    c.scale(2, 2);
    c.transform(1, -0.055, -0.18, 1, 76, 52);
    c.lineJoin = 'round';
    const line = (word, top, sx, sy, colors) => {
      const grad = c.createLinearGradient(0, 0, 0, 100);
      colors.forEach((col, i) => grad.addColorStop(i / (colors.length - 1), col));
      for (const [dy, width, color] of [[7, 14, '#030c20'], [4, 10, '#2269cc'], [0, 7, '#081129'], [0, 0, grad]]) {
        c.save();
        c.translate(0, top + dy);
        c.scale(sx, sy);
        c.lineWidth = width;
        c.strokeStyle = color;
        c.fillStyle = color;
        for (const ch of word) {
          const path = new Path2D(glyphs[ch]);
          if (width) c.stroke(path);
          else c.fill(path, 'evenodd');
          c.translate(({ I: 27, L: 61 }[ch] || 70) + 7, 0);
        }
        c.restore();
      }
    };
    line('GRIDIRON', 0, 0.92, 0.95, ['#ffffff', '#ffffff', '#a9d8ff']);
    line('BLITZ', 106, 1.58, 1.44, ['#fff391', '#ffc513', '#ff7900']);
    // Ink flecks only on the lettering, cached at double resolution.
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = '#07112b48';
    for (let i = 1; i < 1250; i++) {
      c.fillRect(530 * (i * 0.75487766 % 1), 250 * (i * 0.5698403 % 1), i % 19 ? 1.3 : 7, 1);
    }
  }
  ctx.drawImage(logo, x, y, 610 * scale, 326 * scale);
}

function poster(ctx, state, drawBackdrop, menu) {
  if (cover?.complete && cover.naturalWidth) {
    ctx.drawImage(cover, 0, 0, VIEW_W, VIEW_H);
  } else {
    drawBackdrop(ctx, state.cam, state);
    ctx.fillStyle = '#020d2399';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (menu) {
    const shade = ctx.createLinearGradient(0, 0, 850, 0);
    shade.addColorStop(0, '#020919e8');
    shade.addColorStop(0.64, '#020919da');
    shade.addColorStop(1, '#02091900');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 850, VIEW_H);
  }
  if (reduced?.matches) return;
  ctx.save();
  ctx.transform(1, -0.66, 0, 1, 0, 0);
  for (let i = 0; i < 45; i++) {
    const u = (i * 0.618 + state.time * (0.12 + i % 5 * 0.04)) % 1;
    ctx.fillStyle = i % 3 ? '#ffce40' : '#dbfaff';
    ctx.globalAlpha = Math.sin(u * Math.PI) * 0.85;
    ctx.fillRect(310 + 1060 * u, 230 + i * 137 % 1310, 4 + i % 12, 1 + i % 2);
  }
  ctx.restore();
}

function slab(ctx, x, y, w, h, fill) {
  ctx.save();
  ctx.transform(1, 0, -0.19, 1, x, y);
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function drawTitle(ctx, title, state, drawBackdrop) {
  const [home, away] = state.teams;
  state.homeColor = home.endzone;
  state.awayColor = away.endzone;
  state.hype = 0.85;
  ctx.save();
  poster(ctx, state, drawBackdrop, false);
  wordmark(ctx, 40, 111, 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 900 17px system-ui, sans-serif';
  ctx.fillStyle = '#d1e7ff';
  ctx.fillText('7 ON 7     /     ARCADE FOOTBALL', 314, 449);
  slab(ctx, 144, 501, 341, 61, '#c8470c');
  slab(ctx, 144, 496, 341, 61, '#ffce24');
  ctx.fillStyle = '#06142c';
  ctx.font = 'italic 900 28px system-ui, sans-serif';
  ctx.fillText(isTouchEnabled() ? 'TAP TO PLAY' : 'PRESS ANY KEY', 294, 526, 246);
  const x = 436 + (reduced?.matches ? 0 : 4 * Math.sin(title.t * 4));
  ctx.fillText('»', x, 524);
  const y = VIEW_H - 41;
  ctx.fillStyle = '#020b1de8';
  ctx.fillRect(0, y - 36, VIEW_W, 78);
  for (const [i, team] of state.teams.entries()) {
    const dir = i ? 1 : -1;
    ctx.fillStyle = team.color;
    ctx.fillRect(i * 640, y - 36, 640, 4);
    teamBadge(ctx, state.matchup[i], 640 + dir * 75, y + 4, 19);
    ctx.fillStyle = '#eff6ff';
    ctx.font = 'italic 900 20px system-ui, sans-serif';
    ctx.textAlign = i ? 'left' : 'right';
    ctx.fillText(fullName(team).toUpperCase(), 640 + dir * 118, y + 5, 450);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffce24';
  ctx.fillText('VS', 640, y + 5);
  ctx.restore();
  registerTapZones([{ id: 'start', x: 0, y: 0, w: VIEW_W, h: VIEW_H }]);
}

export function drawModes(ctx, state, items) {
  const zones = [];
  const picture = { exhibition: 0, careers: 1, gauntlet: 2, daily: 3, trophies: 4, settings: 5,
    career: 1, careerCoop: 2, careerRival: 0, load: 4 };
  const cols = items.length === 4 ? 2 : 3;
  const short = items.length === 3;
  const extra = items.length === 7;
  const step = 1176 / cols;
  ctx.save();
  const bg = ctx.createRadialGradient(640, 0, 50, 640, 130, 770);
  bg.addColorStop(0, '#1d4986');
  bg.addColorStop(1, '#040917');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.transform(1, 0, -0.45, 1, 0, 0);
  ctx.fillStyle = '#050c202d';
  for (let j = 0; j < 1700; j += 60) ctx.fillRect(j, 0, 30, VIEW_H);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 900 42px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(state.mode.careers ? 'CAREER MODE' : 'PLAY GRIDIRON', 640, 53);
  for (const side of [-1,1]) {
    for (let i = 0; i < 3; i++) slab(ctx, 632 + side * (218 + i * 21), 37, 13, 30, ['#ffcf24','#fe8120','#ee3d26'][i]);
  }
  items.forEach((it, i) => {
    const on = i === state.mode.index;
    const tail = i === 6;
    const x = 60 + (i % cols) * step;
    const h = tail ? 62 : short ? 278 : extra ? 205 : 243;
    const w = tail ? 1160 : step - 16;
    const y = short ? 202 : tail ? 548 : 104 + Math.floor(i / cols) * (h + 16);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + 16, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h - 16);
    ctx.lineTo(x + w - 16, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + 16);
    ctx.closePath();
    ctx.fillStyle = '#193661';
    ctx.fill();
    ctx.clip();
    modeArt(ctx, picture[it.id], x, y, w, h);
    const shade = ctx.createLinearGradient(0, y, 0, y + h);
    shade.addColorStop(0, tail ? '#05122a99' : '#00000000');
    shade.addColorStop(0.56, tail ? '#05122abb' : '#01081800');
    shade.addColorStop(0.84, '#020818dd');
    shade.addColorStop(1, '#030818');
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = on ? '#ffcf24' : '#8eb6ed85';
    ctx.lineWidth = on ? 10 : 3;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = on ? '#ffda38' : '#ffffff';
    ctx.font = 'italic 900 30px system-ui, sans-serif';
    ctx.fillText(it.label, x + 21, y + h - 31, w - 70);
    ctx.fillText('›', x + w - 39, y + h - 32);
    ctx.restore();
    zones.push({ id: 'mode' + i, x, y, w, h });
  });
  ctx.fillStyle = '#fff';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText(items[state.mode.index]?.blurb || '', 640, 650, 1160);
  ctx.fillStyle = '#a6bcd7';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(legend('ARROWS move   -   ENTER to start   -   BACKSPACE goes back   -   F full screen'), 640, 690);
  ctx.restore();
  registerTapZones(zones);
}

import { VIEW_W, VIEW_H, CAM, FIELD } from '../tuning.js';
import { clamp } from '../core/mathx.js';
import { boldText, setFont } from '../core/draw.js';
import { registerTapZones, consumeTap, isTouchEnabled } from '../core/touch.js';
import { TEAMS as ALL_TEAMS, fullName } from '../data/teams.js';

/**
 * Attract-mode title screen.
 *
 * The backdrop is the REAL stadium and field, drawn by the same `drawField` the game uses, with
 * the camera drifting slowly down the sideline — a broadcast beauty shot rather than a painted
 * menu. That is the whole trick here: no new art exists in this file, and none can, because the
 * project generates everything programmatically. What it does instead is point the existing
 * renderer somewhere flattering and put a logo in front of it.
 *
 * Every few seconds the matchup behind the logo changes, which re-colours the bowl and the
 * endzones. It costs nothing (the stadium is cached per colour pair) and it is what makes the
 * screen feel alive instead of looped.
 */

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

/**
 * A chrome fill for the wordmark.
 *
 * The gradient must span the GLYPH, not the line box — text sits on its baseline with the caps
 * reaching up about 0.74em, so a gradient built from `y - size` to `y` puts its brightest stops
 * above the letters entirely and the mark renders as dark bronze. Ask me how I know.
 *
 * The ramp itself is the classic arcade-marquee chrome: bright above a hard horizon line, a
 * flash immediately below it, then warm gold to the baseline. `t` slides that horizon, which is
 * what makes the letters look like they are catching a moving light.
 */
function chrome(ctx, y, size, t) {
  const top = y - size * 0.74;
  const g = ctx.createLinearGradient(0, top, 0, y + size * 0.04);
  // The horizon travels through the middle of the glyph and never off either end.
  const h = 0.46 + Math.sin(t * 0.9) * 0.1;
  g.addColorStop(0, '#fffdf0');
  g.addColorStop(Math.max(0.02, h - 0.22), '#ffe27a');
  g.addColorStop(h - 0.01, '#c8801a');
  g.addColorStop(h, '#7a4408');
  g.addColorStop(h + 0.012, '#fff6c4');
  g.addColorStop(Math.min(0.97, h + 0.3), '#f5c518');
  g.addColorStop(1, '#e0a02a');
  return g;
}

export function drawTitle(ctx, title, state, drawBackdrop) {
  // The live pair, already applied through `setMatchup` by the attract reel. Read, never written:
  // `ALL_TEAMS` is the whole league and assigning into it would corrupt the league.
  const home = state.teams[0];
  const away = state.teams[1];
  state.homeColor = home.endzone;
  state.awayColor = away.endzone;
  state.hype = 0.85;

  drawBackdrop(ctx, state.cam, state);

  // Darken the lower field so the wordmark and the prompt read over turf at any camera position.
  const scrim = ctx.createLinearGradient(0, CAM.HORIZON - 40, 0, VIEW_H);
  scrim.addColorStop(0, 'rgba(4,7,13,0.0)');
  scrim.addColorStop(0.55, 'rgba(4,7,13,0.40)');
  scrim.addColorStop(1, 'rgba(4,7,13,0.72)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, CAM.HORIZON - 40, VIEW_W, VIEW_H - CAM.HORIZON + 40);

  const t = title.t;
  const cx = VIEW_W / 2;

  // --- the wordmark ---------------------------------------------------------------------------
  // GRIDIRON sits above and narrower; BLITZ is the one that should hit you. Both get a hard
  // offset slab behind them rather than a blur, which is the arcade-marquee look and also the
  // only shadow that survives being drawn over a bright endzone.
  const gy = 214;
  const by = 316;

  ctx.save();
  ctx.textAlign = 'center';

  setFont(ctx, 74);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillText('GRIDIRON', cx + 6, gy + 7);
  boldText(ctx, 'GRIDIRON', cx, gy, 74, chrome(ctx, gy, 74, t), 'center', '#1a1005');

  setFont(ctx, 128);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillText('BLITZ', cx + 9, by + 10);
  boldText(ctx, 'BLITZ', cx, by, 128, chrome(ctx, by, 128, t + 0.6), 'center', '#1a1005');

  // A rule under the mark, drawn from the two teams currently on screen — the only place the
  // attract matchup is stated, and it doubles as the thing that tells you the colours mean
  // something.
  const ruleY = by + 34;
  const gw = 300;
  const rg = ctx.createLinearGradient(cx - gw, 0, cx + gw, 0);
  rg.addColorStop(0, 'rgba(0,0,0,0)');
  rg.addColorStop(0.3, home.color);
  rg.addColorStop(0.7, away.color);
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(cx - gw, ruleY, gw * 2, 4);

  boldText(ctx, `${fullName(home).toUpperCase()}  vs  ${fullName(away).toUpperCase()}`,
    cx, ruleY + 28, 17, 'rgba(220,232,246,0.82)', 'center');
  ctx.restore();

  // --- the prompt -----------------------------------------------------------------------------
  // Pulsed, not blinking. A hard on/off flash at this size reads as a fault on an LCD.
  const pulse = 0.62 + 0.38 * Math.sin(t * 3.4);
  const prompt = isTouchEnabled() ? 'TAP TO PLAY' : 'PRESS ANY KEY';
  ctx.save();
  ctx.globalAlpha = pulse;
  boldText(ctx, prompt, cx, VIEW_H - 96, 34, '#ffd23f', 'center');
  ctx.restore();

  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(190,204,224,0.6)';
  ctx.textAlign = 'center';
  ctx.fillText('ONE PLAYER, HEAD TO HEAD, OR BOTH ON THE SAME TEAM   -   CAREERS TOO', cx, VIEW_H - 56);

  // The whole screen is the button on touch.
  registerTapZones([{ id: 'start', x: 0, y: 0, w: VIEW_W, h: VIEW_H }]);
}

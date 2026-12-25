import { VIEW_W, VIEW_H, LOCKIN } from '../tuning.js';
import { clamp } from '../core/mathx.js';
import { boldText } from '../core/draw.js';
import * as audio from '../core/audio.js';
import { TEAMS, fullName } from '../data/teams.js';
import { fromTheRafters } from '../game/announcer.js';
import { isSpeaking, hush } from '../game/speech.js';
import { teamBadge } from './badge.js';

/**
 * A TEAM IS PICKED: a slam, its name across the screen, and the voice in the rafters saying it.
 *
 * With `then` it is the last thing before a game or a career, so it takes the screen and waits for the voice, up to
 * a limit and never past a press. Without it, it is the first of two picks: a strip across the top that is in
 * nobody's way.
 */

export function createLockIn(teams, then = null, both = false) {
  // Home was said when it was picked, unless both came at once.
  const [a, b] = teams.map((i) => fullName(TEAMS[i]));
  const line = !b ? `${a}.` : both ? `${a}, versus, ${b}.` : `Versus, ${b}.`;
  audio.slam();
  return { teams, then, line, both, t: 0, said: false, voice: false, over: false };
}

/** Returns true when whatever called this may carry on. A strip is always true. */
export function stepLockIn(k, dt, press) {
  k.t += dt;
  if (!k.said && k.t >= LOCKIN.VOICE_AT) { k.said = true; k.voice = fromTheRafters(k.line); }
  if (!k.then) { k.over = k.t > LOCKIN.STRIP; return true; }
  if (press && k.t > LOCKIN.GRACE) return true;
  if (k.t < LOCKIN.LEAST) return false;
  return !(k.voice && isSpeaking()) || k.t > (k.both ? LOCKIN.MOST_BOTH : LOCKIN.MOST);
}

/** Changed his mind. */
export const dropLockIn = () => { hush(); return null; };

const out = (x) => 1 - (1 - clamp(x, 0, 1)) ** 3;

function side(ctx, i, x, dir, k) {
  const t = TEAMS[i];
  const at = x + dir * (1 - k) * VIEW_W * 0.6;
  teamBadge(ctx, i, at, VIEW_H / 2 - 74, 84 * (1.5 - 0.5 * k));
  boldText(ctx, t.city.toUpperCase(), at, VIEW_H / 2 + 88, 30, '#ffffff', 'center');
  boldText(ctx, t.name.toUpperCase(), at, VIEW_H / 2 + 146, 58, t.accent, 'center');
}

export function drawLockIn(ctx, k) {
  ctx.save();
  if (!k.then) {
    const i = k.teams[0];
    const t = TEAMS[i];
    const a = out(k.t / 0.16);
    ctx.globalAlpha = clamp((LOCKIN.STRIP - k.t) / 0.35, 0, 1);
    ctx.fillStyle = t.dark;
    ctx.fillRect(0, 12, VIEW_W, 118);
    ctx.fillStyle = t.color;
    ctx.fillRect(0, 18, VIEW_W * a, 106);
    teamBadge(ctx, i, VIEW_W / 2 - 400, 71, 34 * (2 - a));
    boldText(ctx, fullName(t).toUpperCase(), VIEW_W / 2 + 40, 88, Math.min(50, 1150 / fullName(t).length) * (1.5 - a * 0.5), '#ffffff', 'center');
  } else {
    ctx.fillStyle = '#06080d';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const [h, w] = k.teams;
    const a = out(k.t / 0.2);
    const shake = Math.max(0, 0.35 - k.t) * 26;
    ctx.translate(Math.sin(k.t * 90) * shake, Math.cos(k.t * 77) * shake);
    if (w == null) {
      ctx.fillStyle = TEAMS[h].color;
      ctx.fillRect(-40, VIEW_H / 2 - 210, (VIEW_W + 80) * a, 400);
      side(ctx, h, VIEW_W / 2, -1, a);
    } else {
      const slant = 70;
      for (const [i, s] of [[h, -1], [w, 1]]) {
        const edge = VIEW_W / 2;
        const far = edge + s * (edge + 60) * a;
        ctx.fillStyle = TEAMS[i].color;
        ctx.beginPath();
        ctx.moveTo(edge + slant, VIEW_H / 2 - 230); ctx.lineTo(far, VIEW_H / 2 - 230); ctx.lineTo(far, VIEW_H / 2 + 200); ctx.lineTo(edge - slant, VIEW_H / 2 + 200);
        ctx.closePath();
        ctx.fill();
      }
      side(ctx, h, VIEW_W * 0.25, -1, a);
      side(ctx, w, VIEW_W * 0.75, 1, a);
      ctx.strokeStyle = '#06080d';
      ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(VIEW_W / 2 + slant, VIEW_H / 2 - 232); ctx.lineTo(VIEW_W / 2 - slant, VIEW_H / 2 + 202); ctx.stroke();
      boldText(ctx, 'VS', VIEW_W / 2, VIEW_H / 2 + 14, 74 * (1.6 - 0.6 * a), '#ffd23f', 'center');
    }
    if (k.t < 0.12) { ctx.fillStyle = `rgba(255,255,255,${0.6 * (1 - k.t / 0.12)})`; ctx.fillRect(-60, -60, VIEW_W + 120, VIEW_H + 120); }
  }
  ctx.restore();
}

import { VIEW_W, VIEW_H, TIPS } from '../tuning.js';
import { clamp } from '../core/mathx.js';
import { boldText, roundRect, setFont } from '../core/draw.js';
import { isTouchEnabled } from '../core/touch.js';
import { labelFor, onPad } from '../core/input.js';
import { tipsOn } from '../game/settings.js';

/**
 * THE COACH IN YOUR EAR. One short sentence the first couple of times something new happens, in the
 * words of whatever is in the player's hands, and never again after that. It never stops the game and
 * it never takes a button. What has been seen is remembered between sessions.
 */

const KEY = 'gridiron.tips';
let seen = {};
try { seen = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* private mode: this session only */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* fine */ } };
export const forgetTips = () => { seen = {}; keep(); };

/** What to call a button: its name on the pad, its key, or the thing to tap. */
const word = (a, key) => (isTouchEnabled() ? { turbo: 'TURBO', a: 'JUKE', b: 'DIVE', c: 'SPIN', start: 'SWITCH' }[a] : !onPad(0) && key ? key : labelFor(a, 0));

/** In order: the first that is true and still worth saying wins. */
const LIST = [
  { id: 'throw', on: (s) => s.live && s.throwing, say: () => (isTouchEnabled() ? 'TAP A RECEIVER\'S LETTER TO THROW TO HIM. GREEN IS OPEN' : 'PRESS A RECEIVER\'S LETTER TO THROW TO HIM. GREEN IS OPEN') },
  { id: 'yellow', on: (s) => s.phase === 'presnap' && !s.defending, say: () => 'IT IS 30 YARDS FOR A FIRST DOWN. GET PAST THE YELLOW LINE' },
  { id: 'run', on: (s) => s.live && s.carrying, say: () => `YOU HAVE THE BALL. RUN! HOLD ${word('turbo')} TO GO FASTER` },
  { id: 'moves', on: (s) => s.live && s.carrying && seen.run >= 1 && s.t > 0.8, say: () => `SOMEBODY IN THE WAY? ${word('a', 'SPACE')} JUKES HIM, ${word('c')} SPINS OFF HIM` },
  { id: 'defend', on: (s) => s.phase === 'presnap' && s.defending, say: () => 'NOW STOP THEM. YOU ARE THE ONE WITH THE RING ROUND HIS FEET' },
  { id: 'tackle', on: (s) => s.live && s.defending, say: () => `RUN INTO HIM TO HIT HIM. ${word('b')} IS A DIVE, ${word('start')} CHANGES PLAYER` },
  { id: 'fourth', on: (s) => s.phase === 'presnap' && !s.defending && s.down === 4, say: () => 'LAST CHANCE. PUNTS AND FIELD GOALS ARE ON THE SPECIAL PAGE' },
];

let now = null;
export const currentTip = () => now?.text || null;
export const clearTip = () => { now = null; };

/** `s` is the situation: { phase, live, throwing, carrying, defending, down, t: seconds into the play }. */
export function updateTips(s, dt) {
  if (!tipsOn()) { now = null; return; }
  if (now) {
    now.t += dt;
    const still = now.tip.on(s);
    if (now.t > TIPS.LONGEST || (!still && now.t > TIPS.SHORTEST) || s.phase === 'playcall') now = null;
    // Something more useful to say than the rest of the last one.
    else if (still || now.t < TIPS.SHORTEST) return;
  }
  const tip = LIST.find((x) => (seen[x.id] || 0) < TIPS.TIMES && x.on(s));
  if (!tip) return;
  seen[tip.id] = (seen[tip.id] || 0) + 1;
  keep();
  now = { tip, text: tip.say(), t: 0 };
}

export function drawTip(ctx) {
  if (!now) return;
  const a = clamp(now.t * 5, 0, 1);
  const touch = isTouchEnabled();
  const size = touch ? 15 : 18;
  setFont(ctx, size);
  const w = Math.min(touch ? 548 : 818, ctx.measureText(now.text).width + 77);
  const x = touch ? 649 - w / 2 : clamp(VIEW_W / 2 + 90 - w / 2, 380, VIEW_W - 30 - w);
  const y = VIEW_H - 74 + (1 - a) * 12;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(10,16,28,0.92)';
  roundRect(ctx, x, y, w, 46, 10);
  ctx.fill();
  ctx.strokeStyle = '#7fd6ff';
  ctx.lineWidth = 2;
  ctx.stroke();
  boldText(ctx, 'TIP', x + 18, y + 30, 15, '#7fd6ff');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  setFont(ctx, size);
  ctx.fillText(now.text, x + 56, y + 29, w - 69);
  ctx.restore();
}

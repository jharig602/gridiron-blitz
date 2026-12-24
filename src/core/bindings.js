/**
 * WHICH BUTTON DOES WHAT, and what that button is called on the thing in your hands.
 *
 * Gamepad bindings are kept per controller model, so a PS5 pad and a Steam Controller can differ.
 * Keys are kept as EXTRAS on top of the built-in ones: a Steam Controller outside a Steam game sends
 * keyboard keys and mouse clicks, not gamepad buttons, and the game cannot tell it from a keyboard.
 * A key given a job here loses any other job it had.
 */
const KEY = 'gridiron-controls';

export const ACTIONS = [
  { id: 'turbo', label: 'TURBO', blurb: 'Hold to sprint' },
  { id: 'a', label: 'JUKE  /  1ST RECEIVER', blurb: 'Also snaps the ball and kicks' },
  { id: 'b', label: 'DIVE TACKLE  /  2ND RECEIVER', blurb: 'Late hits too' },
  { id: 'c', label: 'SPIN  /  3RD RECEIVER', blurb: 'Pitches it on an option' },
  { id: 'start', label: 'SWITCH PLAYER', blurb: "On the play call, runs the coach's pick" },
  { id: 'pause', label: 'PAUSE', blurb: '' },
  { id: 'ok', label: 'MENU SELECT', blurb: '', menu: true },
  { id: 'back', label: 'MENU BACK', blurb: '', menu: true },
];

const STANDARD = { turbo: [7, 5], a: [0], b: [2], c: [1], start: [3, 4], pause: [9], ok: [0], back: [1] };
const DPAD = { up: [12], down: [13], left: [14], right: [15] };
/** A PlayStation pad in a browser that does not rearrange it: square is 0, cross is 1. */
const SONY_RAW = { turbo: [7, 5], a: [1], b: [0], c: [2], start: [3, 4], pause: [9], ok: [1], back: [2] };

const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', 'MENU', 'L-STICK', 'R-STICK', 'D-UP', 'D-DOWN', 'D-LEFT', 'D-RIGHT', 'GUIDE'];
const PS = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'CREATE', 'OPTIONS', 'L3', 'R3', 'D-UP', 'D-DOWN', 'D-LEFT', 'D-RIGHT', 'PS', 'TOUCHPAD'];
/** The four on the back, which only a Steam Controller read by core/steampad.js has. */
const STEAM_EXTRA = { 17: '•••', 18: 'L4', 19: 'R4', 20: 'L5', 21: 'R5' };
const PS_RAW = ['□', '✕', '○', '△', 'L1', 'R1', 'L2', 'R2', 'CREATE', 'OPTIONS', 'L3', 'R3', 'PS', 'TOUCHPAD'];

export const NAME_STYLES = ['auto', 'xbox', 'playstation'];
let store = { pads: {}, keys: {}, names: 'auto', swap: false };

export function loadBindings() {
  store = { pads: {}, keys: {}, names: 'auto', swap: false };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
    const known = new Set(ACTIONS.map((a) => a.id));
    const clean = (o, ok) => Object.fromEntries(Object.entries(o || {})
      .filter(([k, v]) => known.has(k) && Array.isArray(v) && v.every(ok)));
    for (const [id, m] of Object.entries(s.pads || {})) store.pads[id] = clean(m, Number.isInteger);
    store.keys = clean(s.keys, (v) => typeof v === 'string');
    if (NAME_STYLES.includes(s.names)) store.names = s.names;
    store.swap = !!s.swap;
  } catch { /* the defaults are fine */ }
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* this session only */ } };

const isSony = (gp) => /054c|dualsense|dualshock|playstation|sony/i.test(gp?.id || '');
const defaultsFor = (gp) => (gp.mapping === 'standard' ? { ...STANDARD, ...DPAD } : isSony(gp) ? SONY_RAW : STANDARD);
export const bindingsFor = (gp) => ({ ...defaultsFor(gp), ...store.pads[gp.id] });

/** Give a gamepad button a job. If another job in the same group had it, that job takes the old one. */
export function bindButton(gp, action, button) {
  const now = bindingsFor(gp);
  const mine = store.pads[gp.id] = { ...store.pads[gp.id] };
  const menu = (id) => !!ACTIONS.find((a) => a.id === id)?.menu;
  for (const { id } of ACTIONS) {
    if (id === action || menu(id) !== menu(action) || !now[id].includes(button)) continue;
    const left = now[id].filter((b) => b !== button);
    mine[id] = left.length ? left : now[action].filter((b) => b !== button);
  }
  mine[action] = [button];
  save();
}

const MOVES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
/** Give a key or a mouse button a job. Movement keys are refused, or a stick sending arrows breaks. */
export function bindKey(action, code) {
  if (MOVES.has(code) || /^F\d+$/.test(code)) return false;
  for (const id of Object.keys(store.keys)) store.keys[id] = store.keys[id].filter((c) => c !== code);
  store.keys[action] = [code];
  save();
  return true;
}
export const extraKeys = (action) => store.keys[action] || [];
/** The job a player gave this key, or null if it is still doing what it always did. */
export const keyJob = (code) => Object.keys(store.keys).find((id) => store.keys[id].includes(code)) || null;

export function resetBindings() { store.pads = {}; store.keys = {}; save(); }
export const swapped = () => store.swap;
export function toggleSwap() { store.swap = !store.swap; save(); }
export const nameStyle = () => store.names;
export function cycleNames(dir = 1) {
  store.names = NAME_STYLES[(NAME_STYLES.indexOf(store.names) + dir + NAME_STYLES.length) % NAME_STYLES.length];
  save();
}

export function buttonName(gp, i) {
  if (/28de/i.test(gp.id) && STEAM_EXTRA[i]) return STEAM_EXTRA[i];
  const ps = store.names === 'auto' ? isSony(gp) : store.names === 'playstation';
  const raw = gp.mapping !== 'standard';
  const table = raw ? (isSony(gp) ? PS_RAW : []) : ps ? PS : XBOX;
  return table[i] || `BUTTON ${i + 1}`;
}

export function keyName(code) {
  const special = { Mouse0: 'LEFT CLICK', Mouse1: 'MIDDLE CLICK', Mouse2: 'RIGHT CLICK', Escape: 'ESC', ShiftLeft: 'SHIFT', ShiftRight: 'R-SHIFT', ControlLeft: 'CTRL', ControlRight: 'R-CTRL', PageUp: 'PAGE UP', PageDown: 'PAGE DOWN' };
  return special[code] || code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'NUM ').toUpperCase();
}

/** What a controller calls itself, without the vendor codes. */
export function padName(gp) {
  if (/dualsense|0ce6|0df2/i.test(gp.id)) return 'PS5 CONTROLLER';
  if (/dualshock|05c4|09cc/i.test(gp.id)) return 'PS4 CONTROLLER';
  if (/28de/i.test(gp.id)) return 'STEAM CONTROLLER';
  if (/xinput|xbox/i.test(gp.id)) return 'XBOX-STYLE CONTROLLER';
  return gp.id.replace(/\(.*$/, '').trim().slice(0, 28).toUpperCase() || 'CONTROLLER';
}

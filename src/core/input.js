import { MOVE } from '../tuning.js';
import { clamp } from './mathx.js';
import { bindingsFor, extraKeys, keyJob, swapped, buttonName, keyName } from './bindings.js';
import { steamPads, watchSteamPads } from './steampad.js';
import { isTouchEnabled } from './touch.js';

/**
 * Keyboard + Gamepad -> one abstract action set.
 *
 * Two player slots exist from the start even though Milestone 1 only drives slot 0, so local
 * 2-player never requires a refactor of anything downstream. Game code must never read raw
 * key codes — only `pad(slot)`.
 *
 * Slot 0 keyboard: WASD or Arrows, Shift = turbo, Space/J = juke, K = dive, L = spin.
 * Slot 1 keyboard: Numpad 8456, RightShift = turbo, Numpad0 = juke, Numpad1 = dive, Numpad2 = spin.
 * Gamepads: see `assign` below for whose is whose, and core/bindings.js for what each button does.
 */

const KEYMAP = [
  {
    up: ['KeyW', 'ArrowUp'],
    down: ['KeyS', 'ArrowDown'],
    left: ['KeyA', 'ArrowLeft'],
    right: ['KeyD', 'ArrowRight'],
    turbo: ['ShiftLeft', 'ShiftRight'],
    a: ['Space', 'KeyJ'],
    b: ['KeyK'],
    c: ['KeyL'],
    start: ['Enter'],
  },
  {
    // Numpad, so slot 1 doesn't collide with slot 0's JKL action keys.
    up: ['Numpad8'],
    down: ['Numpad5'],
    left: ['Numpad4'],
    right: ['Numpad6'],
    turbo: ['ShiftRight'],
    a: ['Numpad0'],
    b: ['Numpad1'],
    c: ['Numpad2'],
    start: ['NumpadEnter'],
  },
];

const held = new Set();
/** Keys pressed this frame, cleared by clearPressed() after the update — edge-triggered reads. */
const pressed = new Set();

const pads = [newPad(), newPad()];

function newPad() {
  return {
    moveX: 0,
    moveY: 0,
    mag: 0,
    turbo: false,
    a: false,
    b: false,
    c: false,
    start: false,
    /** 'keys' or 'pad': whichever this player touched last. Prompts are written for it. */
    device: 'keys',
    gp: null,
    pausePressed: false,
    /** One-frame edges for MENUS, where A is yes and B is no whatever they do in the game. */
    menu: { ok: false, back: false, go: false, alt: false },
    _menu: {},
    aPressed: false,
    bPressed: false,
    cPressed: false,
    startPressed: false,
    // Hold duration and release edges, for the tap-vs-hold passing trajectory. A throw is
    // committed on RELEASE, so the game needs to know how long the button was down.
    aHeldT: 0,
    bHeldT: 0,
    cHeldT: 0,
    aReleased: false,
    bReleased: false,
    cReleased: false,
    _prevA: false,
    _prevB: false,
    _prevC: false,
    _prevStart: false,
  };
}

/** Debug hotkeys, registered by name so dbg.js doesn't have to know key codes. */
const hotkeys = new Map();

/**
 * Every key the game binds, and therefore every key the BROWSER must be told to keep its hands
 * off. Kept as one list rather than a pile of conditions, because a binding added to `KEYMAP` and
 * not added here is a key that half-works: the game reads it AND the browser acts on it.
 *
 * The ones that actually bite:
 *   - TAB moves focus to the next element and takes the keyboard away from the canvas entirely.
 *     Switching defender with it used to hand the page to the address bar.
 *   - SPACE and the ARROWS and PAGE UP/DOWN scroll the page.
 *   - BACKSPACE was history-back for years and still is in some shells.
 *   - F1 to F4 open help, search and so on, and the game uses them. ONLY those four: this once took
 *     every F-key, which quietly killed F5 (refresh) and F11 (full screen).
 *   - ENTER activates whatever the browser thinks is focused.
 *
 * MODIFIED presses are deliberately left alone. Ctrl+T, Ctrl+W, Ctrl+R, Alt+Tab and the rest are
 * the user's, not the game's — swallowing those would trap somebody in a tab they cannot leave.
 */
const GAME_KEYS = new Set([
  'Tab', 'Space', 'Enter', 'Backspace', 'Escape', 'Delete',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End',
  'ShiftLeft', 'ShiftRight',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'KeyK', 'KeyL',
  'KeyF', 'KeyR', 'KeyB', 'KeyM', 'KeyP', 'KeyV', 'KeyX', 'KeyZ',
  'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9',
  'Numpad0', 'Numpad1', 'Numpad2', 'Numpad4', 'Numpad5', 'Numpad6', 'Numpad8', 'NumpadEnter',
  'F1', 'F2', 'F3', 'F4',
]);

let attached = false;

export function attachInput(target = window) {
  if (attached) return;
  attached = true;
  watchSteamPads();

  target.addEventListener('keydown', (e) => {
    // A modified press belongs to the browser, always. Everything else the game binds is ours.
    const job = keyJob(e.code);
    const modified = !job && !capture && (e.ctrlKey || e.altKey || e.metaKey);
    if (!modified && (job || GAME_KEYS.has(e.code) || (capture && !/^F\d/.test(e.code)))) e.preventDefault();
    if (modified) return;
    if (!held.has(e.code)) pressed.add(e.code);
    held.add(e.code);
    // A key the player has given a job is that job, not a shortcut. A Steam Controller's B sends ESC.
    const fn = !job && !capture && hotkeys.get(e.code);
    if (fn) fn();
  });

  target.addEventListener('keyup', (e) => {
    if (!e.ctrlKey && !e.altKey && !e.metaKey && GAME_KEYS.has(e.code)) e.preventDefault();
    held.delete(e.code);
  });
  // Mouse buttons count as keys, for a controller that sends clicks. They only do anything if bound.
  target.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    const code = `Mouse${e.button}`;
    if (!capture && !keyJob(code)) return;
    if (!held.has(code)) pressed.add(code);
    held.add(code);
  });
  target.addEventListener('pointerup', (e) => held.delete(`Mouse${e.button}`));
  target.addEventListener('contextmenu', (e) => { if (capture || keyJob('Mouse2')) e.preventDefault(); });
  // Losing focus mid-sprint should not leave turbo stuck on. Also covers ALT-TAB away, which
  // fires blur without ever delivering the keyup.
  target.addEventListener('blur', () => { held.clear(); pressed.clear(); });
}

export function onHotkey(code, fn) {
  hotkeys.set(code, fn);
}

/**
 * "Was this key pressed this frame?" — and CONSUMES the edge, so it answers true exactly once.
 *
 * The consume matters because SIM.DT is 1/120 while input is sampled once per displayed frame:
 * a 60Hz frame runs two update substeps, and without this a single tap would fire its action in
 * both. That is the same hazard `createLoop` documents for pad buttons, which solve it with
 * `consumeEdges`. Keys had no equivalent, so the read does it.
 *
 * This means one key belongs to ONE reader per frame. Every current caller reads its key in a
 * single place; if two ever need the same code, latch it into state rather than reading twice.
 */
export function keyPressed(code) {
  if (!pressed.has(code)) return false;
  pressed.delete(code);
  return true;
}

/** Is any of these down right now? */
export const keyHeld = (...codes) => anyHeld(codes);

function anyHeld(codes) {
  for (const c of codes) if (held.has(c)) return true;
  return false;
}

const down = (gp, i) => { const b = gp.buttons[i]; return !!b && (b.pressed || b.value > 0.35); };
const anyDown = (gp) => gp.buttons.some((_, i) => down(gp, i));
const connected = () => [...(navigator.getGamepads ? navigator.getGamepads() : []), ...steamPads()].filter((g) => g && g.connected);

/** One gamepad, as actions. */
function readPad(gp) {
  const m = bindingsFor(gp);
  const on = (k) => (m[k] || []).some((i) => down(gp, i));
  let x = gp.axes[0] || 0;
  let y = -(gp.axes[1] || 0); // stick down is +1; downfield is +y
  if (Math.hypot(x, y) <= MOVE.DEADZONE) x = y = 0;
  let dx = on('right') - on('left');
  let dy = on('up') - on('down');
  // Without the standard layout the D-pad is a "hat": eight directions on one axis, 1.29 at rest.
  const hat = gp.axes[9];
  if (gp.mapping !== 'standard' && hat !== undefined && Math.abs(hat) <= 1.01) {
    const t = Math.round((hat + 1) * 3.5) * (Math.PI / 4);
    // An axis nobody has touched reads exactly 0, which is not one of the eight.
    if (hat !== 0) { dx = Math.round(Math.sin(t)); dy = Math.round(Math.cos(t)); }
  }
  if (dx || dy) { x = dx; y = dy; }
  const out = { gp, x, y, any: anyDown(gp) };
  for (const k of ['turbo', 'a', 'b', 'c', 'start', 'pause', 'ok', 'back']) out[k] = on(k);
  return out;
}

/**
 * WHOSE CONTROLLER IS IT. Alone, every controller drives player one, so it never matters which one
 * the browser happened to list first. With two people each controller belongs to a seat, and it takes
 * one by having a button pressed: first come is player one.
 *
 * Steam shows a PlayStation pad TWICE, once as itself and once as the Xbox pad it is pretending to
 * be. The twin's presses always land with the original's, so it waits a moment and is refused.
 */
const TWIN = 0.12;
const owner = [null, null];
const lastEdge = new Map();
const waiting = new Map();
const wasAny = new Map();
let clock = 0;
let split = false;
export const setPadSplit = (two) => { split = !!two; };

function assign(list) {
  const here = new Set(list.map((g) => g.index));
  for (const s of [0, 1]) if (owner[s] !== null && !here.has(owner[s])) owner[s] = null;
  for (const gp of list) {
    const i = gp.index;
    const any = anyDown(gp);
    if (any && !wasAny.get(i)) {
      lastEdge.set(i, clock);
      if (!owner.includes(i)) {
        if (owner[0] === null && owner[1] === null) owner[0] = i;
        else waiting.set(i, clock);
      }
    }
    wasAny.set(i, any);
  }
  for (const [i, t] of waiting) {
    if (clock - t < TWIN) continue;
    waiting.delete(i);
    if (!here.has(i) || owner.includes(i)) continue;
    const twin = owner.some((o) => o !== null && Math.abs((lastEdge.get(o) ?? -9) - t) <= TWIN);
    const free = owner.indexOf(null);
    if (!twin && free >= 0) owner[free] = i;
  }
}
/** The seat a controller has in a two-player game, or -1 if it has not joined. */
export function seatOf(index) {
  const s = owner.indexOf(index);
  return s < 0 ? -1 : swapped() ? 1 - s : s;
}

/** Listening for one press, for the controller page. Nothing else hears anything while it is on. */
let capture = null;
let muted = 0;
export function captureNext(done) { capture = { t: 0, base: null, done }; }
export const capturing = () => (capture ? Math.max(0, 6 - capture.t) : 0);

function listen(list, dt) {
  const ids = [];
  for (const gp of list) gp.buttons.forEach((_, i) => { if (down(gp, i)) ids.push([gp, i]); });
  const idle = !ids.length && !held.size;
  if (!capture) { muted = idle ? 0 : muted - dt; return; }
  capture.t += dt;
  const name = ([gp, i]) => `${gp.index}:${i}`;
  if (!capture.base) {
    // Wait for the press that opened this to let go. A button that never does is simply ignored.
    if (idle || capture.t > 1.2) capture.base = new Set(ids.map(name));
    return;
  }
  const hit = ids.find((x) => !capture.base.has(name(x)));
  const code = [...pressed][0];
  if (!hit && !code && capture.t < 6) {
    const now = new Set(ids.map(name));
    for (const b of capture.base) if (!now.has(b)) capture.base.delete(b);
    return;
  }
  const { done } = capture;
  capture = null;
  muted = 1.5;
  done(hit ? { gp: hit[0], button: hit[1] } : code ? { code } : null);
}

/** Codes that do this job for player one: the built-in ones, plus the player's, less any reassigned. */
function codesFor(action, builtIn) {
  return [...builtIn.filter((c) => { const j = keyJob(c); return !j || j === action; }), ...extraKeys(action)];
}

let lastPad = null;
/** The controller somebody touched most recently, or the only one there is. */
export const activePad = () => connected().find((g) => g.index === lastPad) || connected()[0] || null;
export const allPads = connected;

/** Poll every slot. Call once per frame, before update. `dt` is the real frame time. */
export function pollInput(dt = 1 / 60) {
  const list = connected();
  clock += dt;
  assign(list);
  if (capture || muted > 0) {
    listen(list, dt);
    pressed.clear();
    for (const p of pads) Object.assign(p, newPad(), { device: p.device, gp: p.gp });
    return;
  }
  const reads = list.map(readPad);
  for (const r of reads) if (r.any || r.x || r.y) lastPad = r.gp.index;

  for (let slot = 0; slot < 2; slot++) {
    const p = pads[slot];
    const km = KEYMAP[slot];
    const key = (k) => anyHeld(slot === 0 ? codesFor(k, km[k] || []) : km[k] || []);
    const mine = reads.filter((r) => (split ? seatOf(r.gp.index) === slot : slot === 0));
    const on = (k) => mine.some((r) => r[k]);

    let mx = (anyHeld(km.right) ? 1 : 0) - (anyHeld(km.left) ? 1 : 0);
    let my = (anyHeld(km.up) ? 1 : 0) - (anyHeld(km.down) ? 1 : 0);
    const keyed = mx || my || ['turbo', 'a', 'b', 'c', 'start'].some(key);
    const live = mine.find((r) => r.any || r.x || r.y);
    if (live) { p.device = 'pad'; p.gp = live.gp; }
    else if (keyed) p.device = 'keys';
    if (p.device === 'pad' && !mine.some((r) => r.gp.index === p.gp?.index)) p.device = 'keys';

    const push = mine.reduce((m, r) => (Math.hypot(r.x, r.y) > Math.hypot(m.x, m.y) ? r : m), { x: 0, y: 0 });
    if (push.x || push.y) { mx = push.x; my = push.y; }

    const turbo = key('turbo') || on('turbo');
    const a = key('a') || on('a');
    const b = key('b') || on('b');
    const c = key('c') || on('c');
    const start = key('start') || on('start');

    // Normalize so diagonals aren't faster than cardinals.
    const mag = Math.hypot(mx, my);
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }

    p.moveX = mx;
    p.moveY = my;
    p.mag = clamp(Math.hypot(mx, my), 0, 1);
    p.turbo = turbo;

    p.aPressed = a && !p._prevA;
    p.bPressed = b && !p._prevB;
    p.cPressed = c && !p._prevC;
    p.startPressed = start && !p._prevStart;

    // A click is already a click on a menu, so a mouse button's job is left out of these.
    const typed = (...ks) => ks.some((k) => anyHeld((slot === 0 ? codesFor(k, km[k] || []) : km[k] || []).filter((q) => !q.startsWith('Mouse'))));
    p.altPressed = false;
    const now = {
      ok: typed('a', 'ok') || on('ok'),
      back: typed('b', 'back') || on('back'),
      go: typed('start') || on('pause'),
      alt: on('start'),
      pause: on('pause') || (slot === 0 && anyHeld(extraKeys('pause'))),
    };
    for (const k of Object.keys(p.menu)) p.menu[k] = now[k] && !p._menu[k];
    p.pausePressed = now.pause && !p._menu.pause;
    p._menu = now;

    // Release edges fire for exactly one frame, and the hold timer is read on that frame —
    // so it must be zeroed AFTER the consumer sees it, not here.
    p.aReleased = !a && p._prevA;
    p.bReleased = !b && p._prevB;
    p.cReleased = !c && p._prevC;
    p.aHeldT = a ? p.aHeldT + dt : p.aReleased ? p.aHeldT : 0;
    p.bHeldT = b ? p.bHeldT + dt : p.bReleased ? p.bHeldT : 0;
    p.cHeldT = c ? p.cHeldT + dt : p.cReleased ? p.cHeldT : 0;
    p._prevA = a;
    p._prevB = b;
    p._prevC = c;
    p._prevStart = start;
    p.a = a;
    p.b = b;
    p.c = c;
    p.start = start;
  }
}

/**
 * On a menu, the four menu edges take over from the game's buttons, so every menu can go on reading
 * `aPressed` for yes and `bPressed` for no. The switch button arrives as `altPressed`.
 */
export function useMenuButtons() {
  for (const p of pads) {
    p.aPressed = p.menu.ok;
    p.bPressed = p.menu.back;
    p.startPressed = p.menu.go;
    p.altPressed = p.menu.alt;
    p.cPressed = false;
  }
}

export const onPad = (slot = 0) => pads[slot].device === 'pad' && !!pads[slot].gp;

/** What to call the button for `action` on whatever this player is holding. */
export function labelFor(action, slot = 0) {
  const p = pads[slot];
  if (onPad(slot)) return buttonName(p.gp, (bindingsFor(p.gp)[action] || [0])[0]);
  if (slot === 0 && extraKeys(action).length) return keyName(extraKeys(action)[0]);
  const keys = [
    { turbo: 'SHIFT', a: 'J', b: 'K', c: 'L', start: 'TAB', pause: 'ESC', ok: 'ENTER', back: 'BACKSPACE' },
    { turbo: 'R-SHIFT', a: 'NUM0', b: 'NUM1', c: 'NUM2', start: 'NUM-ENTER', pause: 'ESC', ok: 'NUM0', back: 'NUM1' },
  ];
  return keys[slot][action];
}

/** A menu's line of small print, written for a keyboard, reworded for a controller. */
export function legend(text, slot = 0) {
  if (isTouchEnabled() && !onPad(slot)) return /ARROWS move/.test(text) ? 'TAP TO CHOOSE   -   DRAG A LIST TO SCROLL IT' : 'TAP TO CHOOSE';
  if (!onPad(slot)) return text;
  return text
    .replace(/ {3}-? *F full screen/, '')
    .replace('DELETE or X', labelFor('start', slot))
    .replace(/BACKSPACE/g, labelFor('back', slot))
    .replace(/ENTER/g, labelFor('ok', slot))
    .replace(/\bESC\b/g, labelFor('pause', slot))
    .replace(/ARROWS/g, 'STICK');
}

/**
 * Drop the one-frame key edges. MUST be called AFTER the frame's update steps, never before.
 *
 * This used to sit at the bottom of `pollInput()`, which runs before `update()` in the same
 * frame — so every key added by a keydown event was cleared before any `keyPressed()` in the
 * update could see it, and that read could never return true. Everything routed through a PAD
 * still worked (pad edges are latched on the pad object), which is why only the keyboard extras
 * were dead: R / B / M on the team-select screen, TAB to switch defender, the 1-9 card keys and
 * BACKSPACE in the play call.
 */
export function clearPressed() {
  pressed.clear();
}

export function pad(slot) {
  return pads[slot];
}

/** A zeroed pad for headless sims and for entities with no human attached. */
export const NULL_PAD = newPad();

/**
 * Did the player press ANYTHING this frame? Consumes, like `keyPressed`.
 *
 * Only for "press any key" screens. Modifier keys are excluded, because tabbing back into the
 * window with shift held would otherwise skip a title screen the player never saw.
 */
export function anyKeyPressed() {
  for (const code of pressed) {
    if (/^(Shift|Control|Alt|Meta)/.test(code)) continue;
    pressed.delete(code);
    return true;
  }
  return false;
}

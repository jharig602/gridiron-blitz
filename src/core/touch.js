import { VIEW_W, VIEW_H } from '../tuning.js';
import { clamp } from './mathx.js';
import { setFont } from './draw.js';

/**
 * Touch controls: a floating virtual stick and a contextual button cluster.
 *
 * This is an INPUT DEVICE, not a parallel control path. It writes into exactly the same
 * abstract pad the keyboard and gamepad produce, including the hold timers and release edges
 * that the tap-vs-lob throw depends on. Nothing downstream of core/input.js knows or cares
 * that a finger is driving.
 *
 * The canvas is a fixed 1280x720 that CSS letterboxes to fit, so every pointer position must be
 * mapped back through getBoundingClientRect() — client pixels are not canvas pixels.
 */

const STICK = {
  ZONE: 0.46, // fraction of screen width that belongs to the stick
  MAX_R: 100, // px of travel for full deflection
  DEAD: 0.16,
};

/** Button geometry in canvas coordinates, spaced so no two overlap. */
const BTN = {
  turbo: { x: 1158, y: 606, r: 66, label: 'TURBO', color: '#f5c518' },
  juke: { x: 1010, y: 640, r: 46, label: 'JUKE', color: '#8fd6a0' },
  dive: { x: 990, y: 520, r: 46, label: 'DIVE', color: '#ff9d6b' },
  spin: { x: 1090, y: 442, r: 46, label: 'SPIN', color: '#7fb6ff' },
  a: { x: 1010, y: 640, r: 50, label: 'A', color: '#7fe0a0' },
  b: { x: 985, y: 512, r: 50, label: 'B', color: '#7fe0a0' },
  c: { x: 1090, y: 424, r: 50, label: 'C', color: '#7fe0a0' },
  tuck: { x: 1204, y: 466, r: 40, label: 'RUN', color: '#cbd5e5' },
  swap: { x: 1010, y: 640, r: 50, label: 'SWAP', color: '#ffd23f' },
  snap: { x: 1158, y: 606, r: 66, label: 'SNAP', color: '#ffd23f' },
  // The power ring is drawn around the outside of it, where a thumb does not cover it. See drawPatMeter.
  kick: { x: 1120, y: 574, r: 78, label: 'KICK', color: '#ffd23f' },
  pause: { x: 1232, y: 128, r: 30, label: 'II', color: '#9fb0c8' },
  // Sits exactly where SPIN does: while a pitch is live it replaces spin, so one button is
  // never two things at once.
  pitch: { x: 1090, y: 442, r: 46, label: 'PITCH', color: '#ffd23f' },
};

/** Which buttons are live in each context. */
const SETS = {
  run: ['turbo', 'juke', 'dive', 'spin', 'pause'],
  pitch: ['turbo', 'juke', 'dive', 'pitch', 'pause'],
  throw: ['turbo', 'a', 'b', 'c', 'tuck', 'pause'],
  defense: ['turbo', 'dive', 'swap', 'pause'],
  presnap: ['snap', 'pause'],
  kick: ['kick', 'pause'],
  // Nothing at all. This had PAUSE in it, which is not drawn here, and a thumb on that corner froze every menu.
  none: [],
};

const btnState = {};
for (const k of Object.keys(BTN)) {
  btnState[k] = { down: false, justDown: false, justUp: false, heldT: 0, pid: null };
}

const stick = { active: false, pid: null, ox: 0, oy: 0, x: 0, y: 0, dx: 0, dy: 0, mag: 0 };

let enabled = false;
let layout = 'none';
let canvasEl = null;
let tapZones = [];
let pendingTap = null;
/** A press currently resting on a tap zone, so a click can charge a lob like a button does. */
let zoneHold = null;
let pausePressed = false;

/**
 * AIMING A KICK. There is no stick: a finger dragged anywhere pushes the target the same distance on the screen,
 * and the thumb holding KICK can slide to do it too, once it has moved further than a thumb does by itself.
 */
const aim = { pid: null, x: 0, by: 0, thumb: null, x0: 0, sliding: false };
const THUMB_SLOP = 16;
/** Canvas pixels the target has been pushed since the last call. */
export function consumeAimDrag() {
  const v = aim.by;
  aim.by = 0;
  return v;
}
/** Where a button is, for whoever draws something around it. */
export const touchButton = (id) => BTN[id];

/** True once since the last call if the on-screen pause button was tapped. */
export function consumePause() {
  const v = pausePressed;
  pausePressed = false;
  return v;
}

export const isTouchEnabled = () => enabled;
export const setTouchEnabled = (v) => {
  enabled = v;
};
export const getTouchLayout = () => layout;

export function setTouchLayout(name) {
  if (SETS[name]) layout = name;
}

/** Rectangular tap targets for this frame (play cards). Replaced every frame by the HUD. */
export function registerTapZones(zones) {
  tapZones = zones || [];
  scrollers = scrollersNext;
  scrollersNext = [];
}

/**
 * LISTS THAT SCROLL. A list says where it is while it is being drawn, and the wheel, a finger dragged up it and
 * its scrollbar all end up in the same `scrollTo(top)`. It lasts exactly as long as the tap zones it was drawn with.
 * `{ x, y, w, h, rowH, most, top(), scrollTo(top) }`, where `most` is the furthest down it goes.
 */
let scrollers = [];
let scrollersNext = [];
/** A list being dragged or still coasting: { s, y0, top0, bar, pid, v, at }. */
let drag = null;
let wheelOwed = 0;
const SCROLL = { SLOP: 9, BAR: 18, NOTCH: 34, COAST: 4.5 };

export function addScroller(s) {
  scrollersNext.push(s);
}
const barAt = (s, x, y) => x > s.x + s.w && x <= s.x + s.w + SCROLL.BAR && y >= s.y && y <= s.y + s.h;
const scrollerAt = (x, y) => scrollers.find((s) => x >= s.x && x <= s.x + s.w + SCROLL.BAR && y >= s.y && y <= s.y + s.h);
/** The same list this frame: it is described afresh every time it is drawn. */
const current = (s) => scrollers.find((o) => o.list === s.list);
const slide = (s, top) => s.scrollTo(clamp(Math.round(top), 0, s.most));

/** A list let go of while it was moving keeps moving for a moment. */
function coast(dt) {
  if (!drag || drag.pid !== null) return;
  const s = current(drag.s);
  drag.v *= Math.exp(-SCROLL.COAST * dt);
  drag.at -= drag.v * dt;
  if (!s || Math.abs(drag.v) < 1.5 || drag.at < 0 || drag.at > s.most) { drag = null; return; }
  slide(s, drag.at);
}

/**
 * A completed tap-zone press since the last call, as `{ id, heldT }`, or null.
 * `heldT` lets a click-and-hold on a receiver badge charge a lob exactly like the button does.
 */
/** One more zone on top of whatever the screen registered. First in the list, so it wins a tie. */
export function addTapZone(zone) {
  tapZones.unshift(zone);
}

/** Take the pending tap only if it is this one. For controls that belong to every screen. */
export function consumeTapOn(id) {
  if (pendingTap?.id !== id) return false;
  pendingTap = null;
  return true;
}

export function consumeTap() {
  const t = pendingTap;
  pendingTap = null;
  return t;
}

/** Diagnostic: what a press at these CANVAS coordinates would hit. */
export function probeTouch(x, y) {
  return { zone: zoneAt(x, y), button: buttonAt(x, y), layout, active: activeButtons() };
}

/** Inspect the raw control state — used by the debug overlay and by automated checks. */
export function debugTouchState() {
  const btns = {};
  for (const id of activeButtons()) {
    const b = btnState[id];
    btns[id] = { down: b.down, justDown: b.justDown, heldT: +b.heldT.toFixed(2) };
  }
  return {
    enabled,
    layout,
    active: activeButtons(),
    stick: { active: stick.active, mag: +stick.mag.toFixed(2), dx: Math.round(stick.dx), dy: Math.round(stick.dy) },
    buttons: btns,
    zones: tapZones.length,
  };
}

function toCanvas(ev) {
  const r = canvasEl.getBoundingClientRect();
  // A canvas that isn't laid out yet (hidden tab, display:none ancestor, pre-layout frame)
  // reports a zero-sized rect. Dividing by that yields Infinity/NaN and silently breaks every
  // hit test, so bail rather than feed garbage coordinates into the controls.
  if (!r.width || !r.height) return null;
  return {
    x: (ev.clientX - r.left) * (VIEW_W / r.width),
    y: (ev.clientY - r.top) * (VIEW_H / r.height),
  };
}

const activeButtons = () => SETS[layout] || [];

function buttonAt(x, y) {
  for (const id of activeButtons()) {
    const b = BTN[id];
    if (Math.hypot(x - b.x, y - b.y) <= b.r * 1.12) return id;
  }
  return null;
}

function zoneAt(x, y) {
  for (const z of tapZones) {
    if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) return z.id;
  }
  return null;
}

function releaseAll() {
  for (const id of Object.keys(btnState)) {
    const b = btnState[id];
    if (b.down) {
      b.down = false;
      b.justUp = true;
      b.pid = null;
    }
  }
  stick.active = false;
  stick.mag = 0;
  aim.pid = aim.thumb = null;
}

export function attachTouch(canvas) {
  canvasEl = canvas;

  const down = (ev) => {
    // Mouse is allowed through so the controls can be driven under automation, but only a real
    // finger switches the on-screen UI on by itself.
    if (ev.pointerType === 'touch') enabled = true;
    ev.preventDefault();
    // Capture keeps tracking a finger that slides off the canvas, but it THROWS NotFoundError
    // whenever the pointer id isn't currently active — which aborts the whole handler and
    // silently kills every button press. It is an optimisation, never a requirement.
    try {
      canvas.setPointerCapture?.(ev.pointerId);
    } catch {
      /* pointer already gone; carry on without capture */
    }
    const p = toCanvas(ev);
    if (!p) return;

    // FIXED BUTTONS WIN OVER WORLD-SPACE ZONES. Receiver badges move with the play and can
    // drift underneath the button cluster; if zones were tested first, a receiver wandering
    // into that corner would silently eat every button press.
    if (enabled) {
      const id = buttonAt(p.x, p.y);
      if (id) {
        const b = btnState[id];
        if (!b.down) {
          b.down = true;
          b.justDown = true;
          b.heldT = 0;
          b.pid = ev.pointerId;
          if (id === 'kick') Object.assign(aim, { thumb: ev.pointerId, x0: p.x, sliding: false });
        }
        return;
      }
    }

    // Tap zones (play cards, receiver badges) work for a MOUSE too, without switching the
    // on-screen touch UI on — that's what makes receivers clickable on a desktop.
    const list = scrollerAt(p.x, p.y);
    drag = null;
    if (list) {
      const bar = barAt(list, p.x, p.y);
      drag = { s: list, y0: p.y, top0: list.top(), at: list.top(), bar, on: bar, pid: ev.pointerId, v: 0, y: p.y, t: ev.timeStamp };
      if (bar) { slide(list, ((p.y - list.y) / list.h) * (list.most + 1) - 0.5); drag.top0 = list.top(); return; }
    }
    const z = zoneAt(p.x, p.y);
    if (z !== null) {
      zoneHold = { id: z, t: 0, pid: ev.pointerId };
      return;
    }

    if (!enabled) return;

    if (layout === 'kick') {
      aim.pid = ev.pointerId;
      aim.x = p.x;
      return;
    }
    if (p.x < VIEW_W * STICK.ZONE && !stick.active) {
      stick.active = true;
      stick.pid = ev.pointerId;
      stick.ox = p.x;
      stick.oy = p.y;
      stick.x = p.x;
      stick.y = p.y;
    }
  };

  const move = (ev) => {
    if (drag && drag.pid === ev.pointerId) {
      const p = toCanvas(ev);
      const s = p && current(drag.s);
      if (!s) return;
      const dy = p.y - drag.y0;
      // Past a wobble it is a drag, and the row it started on was not being picked.
      if (!drag.on && Math.abs(dy) > SCROLL.SLOP) { drag.on = true; zoneHold = null; }
      if (!drag.on) return;
      drag.at = clamp(drag.bar ? drag.top0 + (dy / s.h) * (s.most + s.h / s.rowH) : drag.top0 - dy / s.rowH, 0, s.most);
      const dt = Math.max(0.004, (ev.timeStamp - drag.t) / 1000);
      drag.v += ((p.y - drag.y) / s.rowH / dt - drag.v) * 0.4;
      drag.y = p.y;
      drag.t = ev.timeStamp;
      slide(s, drag.at);
      ev.preventDefault();
      return;
    }
    if (!enabled) return;
    if (ev.pointerId === aim.pid || ev.pointerId === aim.thumb) {
      const p = toCanvas(ev);
      if (!p) return;
      ev.preventDefault();
      if (ev.pointerId === aim.thumb && !aim.sliding) {
        if (Math.abs(p.x - aim.x0) < THUMB_SLOP) return;
        aim.sliding = true;
        aim.tx = p.x;
      }
      const k = ev.pointerId === aim.thumb ? 'tx' : 'x';
      aim.by += p.x - aim[k];
      aim[k] = p.x;
      return;
    }
    if (stick.active && ev.pointerId === stick.pid) {
      const p = toCanvas(ev);
      if (!p) return;
      stick.x = p.x;
      stick.y = p.y;
      ev.preventDefault();
    }
  };

  const up = (ev) => {
    if (drag && drag.pid === ev.pointerId) {
      // Held still and then let go is not a flick.
      if (!drag.on || drag.bar || ev.timeStamp - drag.t > 70) drag = null;
      else drag.pid = null;
    }
    // Zone releases are handled regardless of `enabled`, so mouse clicks still land.
    if (zoneHold && zoneHold.pid === ev.pointerId) {
      pendingTap = { id: zoneHold.id, heldT: zoneHold.t };
      zoneHold = null;
    }
    if (!enabled) return;
    if (ev.pointerId === aim.pid) aim.pid = null;
    if (ev.pointerId === aim.thumb) aim.thumb = null;
    if (stick.active && ev.pointerId === stick.pid) {
      stick.active = false;
      stick.pid = null;
      stick.dx = 0;
      stick.dy = 0;
      stick.mag = 0;
    }
    for (const id of Object.keys(btnState)) {
      const b = btnState[id];
      if (b.down && b.pid === ev.pointerId) {
        b.down = false;
        b.justUp = true;
        b.pid = null;
      }
    }
  };

  canvas.addEventListener('wheel', (ev) => {
    if (ev.ctrlKey || !scrollers.length) return;
    ev.preventDefault();
    const p = toCanvas(ev);
    const s = (p && scrollerAt(p.x, p.y)) || scrollers[0];
    // A mouse sends a hundred at a time, a trackpad sends threes. Neither should lose the change.
    wheelOwed += ev.deltaMode === 1 ? ev.deltaY * SCROLL.NOTCH : ev.deltaMode === 2 ? Math.sign(ev.deltaY) * s.h : ev.deltaY;
    const rows = Math.trunc(wheelOwed / SCROLL.NOTCH);
    if (!rows) return;
    wheelOwed -= rows * SCROLL.NOTCH;
    drag = null;
    slide(s, s.top() + rows);
  }, { passive: false });
  canvas.addEventListener('pointerdown', down, { passive: false });
  canvas.addEventListener('pointermove', move, { passive: false });
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('lostpointercapture', up);
  // A finger leaving mid-sprint must not leave turbo stuck on.
  window.addEventListener('blur', releaseAll);
}

/**
 * Merge touch input into a pad. Runs once per frame after pollInput(), and only overrides the
 * fields touch actually drives, so a keyboard stays usable alongside it.
 */
export function applyTouch(p, dt) {
  // Zone hold timing runs even without the touch UI, so a mouse can charge a lob.
  if (zoneHold) zoneHold.t += dt;
  coast(dt);
  if (!enabled) return;

  if (stick.active) {
    let dx = stick.x - stick.ox;
    let dy = stick.y - stick.oy;
    const len = Math.hypot(dx, dy);
    if (len > STICK.MAX_R) {
      dx = (dx / len) * STICK.MAX_R;
      dy = (dy / len) * STICK.MAX_R;
    }
    stick.dx = dx;
    stick.dy = dy;
    const mag = Math.hypot(dx, dy) / STICK.MAX_R;
    stick.mag = mag < STICK.DEAD ? 0 : (mag - STICK.DEAD) / (1 - STICK.DEAD);
  } else {
    stick.mag = 0;
  }

  if (stick.mag > 0) {
    const len = Math.hypot(stick.dx, stick.dy) || 1;
    p.moveX = (stick.dx / len) * stick.mag;
    // Screen y grows downward, downfield is +y.
    p.moveY = (-stick.dy / len) * stick.mag;
    p.mag = clamp(stick.mag, 0, 1);
  }

  const set = activeButtons();
  for (const id of set) if (btnState[id].down) btnState[id].heldT += dt;

  const on = (id) => set.includes(id) && btnState[id].down;
  const hit = (id) => set.includes(id) && btnState[id].justDown;

  if (on('turbo')) p.turbo = true;
  if (hit('snap') || hit('swap')) p.startPressed = true;
  if (hit('pause')) pausePressed = true;

  // In the throw layout A/B/C are receiver targets and carry hold timers; otherwise they are
  // juke / dive / spin.
  if (layout === 'throw') {
    bindAction(p, 'a', btnState.a);
    bindAction(p, 'b', btnState.b);
    bindAction(p, 'c', btnState.c);
    if (on('tuck')) p.turbo = true;
  } else {
    if (hit('pitch')) p.cPressed = true;
    if (hit('juke')) p.aPressed = true;
    if (hit('dive')) p.bPressed = true;
    if (hit('spin')) p.cPressed = true;
    if (on('juke')) p.a = true;
    if (on('dive')) p.b = true;
    if (on('spin')) p.c = true;
    // HELD, not pressed: the ring fills for as long as it is down. SNAP only ever sent the press.
    if (on('kick')) p.a = true;
  }

  // Edges are cleared once read, so a press fires exactly once.
  for (const id of Object.keys(btnState)) {
    btnState[id].justDown = false;
    btnState[id].justUp = false;
  }
}

function bindAction(p, key, b) {
  if (b.justDown) p[key + 'Pressed'] = true;
  if (b.down) p[key] = true;
  if (b.justUp) {
    p[key + 'Released'] = true;
    p[key + 'HeldT'] = b.heldT;
  }
}

// ---------------------------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------------------------

// Symbols sit inside the same touch circles as the actions they represent.
const shapes = {
  turbo: 'M0 -20L-15 4H-3L-9 21L16 -5H4L13 -20Z',
  juke: 'M-16 18L3 0H-10L3 -13H-4L-2 -19H18L14 -1H8L9 -8L6 -6H19L-6 18Z',
  dive: 'M-19 5L3 -8L18 -13L7 -1L-8 8ZM-19 -5L-3 -12L-8 -6ZM-8 15L11 5L4 12Z',
  spin: 'M13 0A14 14 0 1 0 10 11L5 7A8 8 0 1 1 7 0L1 -2L11 9L21 -2Z',
  tuck: 'M-19 -16L-4 0L-19 16H-9L6 0L-9 -16ZM-3 -16L12 0L-3 16H7L22 0L7 -16Z',
  swap: 'M-18 -10H6V-17L19 -7L6 3V-4H-18ZM18 6H-6V0L-19 9L-6 18V12H18Z',
  snap: 'M-19 9L0 -11L19 9V0L0 -20L-19 0ZM-15 20L0 5L15 20V11L0 -4L-15 11Z',
  kick: 'M-16 -18L-3 -18L-3 1L15 7L19 13L-18 13ZM4 -4L10 -16L14 -12ZM9 0L19 -8L21 -3Z',
  pitch: 'M-19 13Q-17 -10 6 -10L5 -17L20 -6L5 5L6 -3Q-10 -2 -19 13Z',
  pause: 'M-14 -17H-4V17H-14ZM4 -17H14V17H4Z',
};
const glyphs = {};
export function drawTouchControls(ctx) {
  if (!enabled || layout === 'none') return;
  ctx.save();

  if (stick.active) {
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#0b1018';
    ctx.beginPath();
    ctx.arc(stick.ox, stick.oy, STICK.MAX_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#cbd8ea';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.globalAlpha = 0.78;
    ctx.fillStyle = '#f5c518';
    ctx.beginPath();
    ctx.arc(stick.ox + stick.dx, stick.oy + stick.dy, 38, 0, Math.PI * 2);
    ctx.fill();
  } else if (layout !== 'kick') {
    // Idle hint, so the control surface is discoverable before you touch it.
    ctx.globalAlpha = 0.15;
    ctx.strokeStyle = '#cbd8ea';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 12]);
    ctx.beginPath();
    ctx.arc(200, VIEW_H - 155, STICK.MAX_R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.globalAlpha = 1;
  for (const id of activeButtons()) {
    const b = BTN[id];
    const s = btnState[id];
    const pressed = s.down;

    ctx.globalAlpha = pressed ? 0.97 : 0.84;
    const bg = ctx.createLinearGradient(0, b.y - b.r, 0, b.y + b.r);
    bg.addColorStop(0, '#24426b');
    bg.addColorStop(0.55, '#08142d');
    bg.addColorStop(1, '#03091d');
    ctx.fillStyle = pressed ? b.color : bg;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#040c1e';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Charge ring while a receiver button is held, mirroring the badge out on the field.
    if (layout === 'throw' && (id === 'a' || id === 'b' || id === 'c') && s.down) {
      const charge = clamp(s.heldT / 0.55, 0, 1);
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge);
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
    ctx.fillStyle = pressed ? '#0b1018' : b.color;
    if (shapes[id]) {
      ctx.save();
      ctx.translate(b.x, b.y - (id === 'pause' ? 0 : b.r * 0.22));
      ctx.scale(b.r / 49, b.r / 49);
      ctx.fill(glyphs[id] ||= new Path2D(shapes[id]));
      ctx.restore();
      if (id === 'pause') continue;
    }
    ctx.fillStyle = pressed ? '#091328' : '#ffffff';
    setFont(ctx, shapes[id] ? b.r * 0.34 : b.r * 0.82);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, b.x, b.y + (shapes[id] ? b.r * 0.41 : 1), b.r * 1.62);
  }

  ctx.restore();
}

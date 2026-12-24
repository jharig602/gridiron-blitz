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
  none: ['pause'],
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
        }
        return;
      }
    }

    // Tap zones (play cards, receiver badges) work for a MOUSE too, without switching the
    // on-screen touch UI on — that's what makes receivers clickable on a desktop.
    const z = zoneAt(p.x, p.y);
    if (z !== null) {
      zoneHold = { id: z, t: 0, pid: ev.pointerId };
      return;
    }

    if (!enabled) return;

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
    if (!enabled) return;
    if (stick.active && ev.pointerId === stick.pid) {
      const p = toCanvas(ev);
      if (!p) return;
      stick.x = p.x;
      stick.y = p.y;
      ev.preventDefault();
    }
  };

  const up = (ev) => {
    // Zone releases are handled regardless of `enabled`, so mouse clicks still land.
    if (zoneHold && zoneHold.pid === ev.pointerId) {
      pendingTap = { id: zoneHold.id, heldT: zoneHold.t };
      zoneHold = null;
    }
    if (!enabled) return;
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
  } else {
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

    ctx.globalAlpha = pressed ? 0.94 : 0.58;
    ctx.fillStyle = pressed ? b.color : 'rgba(10,15,24,0.78)';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = pressed ? 1 : 0.82;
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
    setFont(ctx, b.label.length > 2 ? b.r * 0.38 : b.r * 0.72);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, b.x, b.y + 1);
  }

  ctx.restore();
}

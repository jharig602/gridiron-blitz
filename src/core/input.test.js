import { pollInput, pad, setPadSplit, useMenuButtons, labelFor, seatOf, captureNext, attachInput } from './input.js';
import { decode } from './steampad.js';
import { loadBindings, bindButton, bindKey, bindingsFor, toggleSwap, resetBindings, buttonName } from './bindings.js';

/**
 * `DBG.padTest()` — controllers, with pretend ones plugged in.
 *
 * Runs the real `pollInput` against fake gamepads: an Xbox-style pad, a PS5 pad with the standard
 * layout, and a PS5 pad a browser has left in its own order. Puts the player's bindings back after.
 */
const KEY = 'gridiron-controls';
const fake = (index, id, mapping = 'standard') => ({
  index, id, mapping, connected: true, axes: mapping === 'standard' ? [0, 0, 0, 0] : [0, 0, 0, 0, 0, 0, 0, 0, 0, 1.2857],
  buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
});

export function runPadTest() {
  const results = [];
  const ok = (name, cond, detail = '') => results.push({ name, pass: !!cond, detail: String(detail) });
  const had = localStorage.getItem(KEY);
  const real = Object.getOwnPropertyDescriptor(navigator, 'getGamepads');
  let list = [];
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => list });
  const tick = (n = 1) => { for (let i = 0; i < n; i++) pollInput(1 / 60); };
  const set = (g, i, v) => { g.buttons[i] = { pressed: v, value: v ? 1 : 0 }; };
  const type = (kind, code) => window.dispatchEvent(new KeyboardEvent(kind, { code, bubbles: true, cancelable: true }));
  const fresh = (...g) => { list = []; tick(3); list = g; setPadSplit(false); tick(12); };

  try {
    attachInput(window);
    localStorage.removeItem(KEY);
    loadBindings();

    const x = fake(0, 'Xbox 360 Controller (XInput STANDARD GAMEPAD)');
    fresh(x);
    const p = pad(0);
    for (const [i, k] of [[0, 'a'], [2, 'b'], [1, 'c'], [7, 'turbo'], [5, 'turbo'], [3, 'start'], [4, 'start']]) {
      set(x, i, true); tick(); const on = p[k]; set(x, i, false); tick();
      ok(`${buttonName(x, i)} does ${k}`, on && !p[k]);
    }
    set(x, 9, true); tick();
    ok('MENU is pause, and is not switch', p.pausePressed && !p.startPressed); set(x, 9, false); tick();
    set(x, 12, true); tick(); ok('the D-pad moves', p.moveY === 1, p.moveY); set(x, 12, false); tick();
    x.buttons[7] = { pressed: false, value: 0.6 }; tick(); ok('a half-pulled trigger counts', p.turbo); set(x, 7, false); tick();
    set(x, 1, true); tick(); useMenuButtons(); ok('B goes back on a menu', p.bPressed && !p.aPressed); set(x, 1, false); tick();
    set(x, 2, true); tick(); useMenuButtons(); ok('and X does not', !p.bPressed); set(x, 2, false); tick();
    ok('prompts name the button', labelFor('b') === 'X', labelFor('b'));
    type('keydown', 'KeyJ'); tick(); type('keyup', 'KeyJ'); tick();
    ok('and go back to keys for a keyboard', labelFor('b') === 'K', labelFor('b'));

    const ps = fake(0, 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)');
    fresh(ps); set(ps, 2, true); tick();
    ok('a PS5 pad says square', p.b && labelFor('b') === '□', labelFor('b')); set(ps, 2, false); tick();
    const raw = fake(0, '054c-0ce6-DualSense Wireless Controller', '');
    fresh(raw); set(raw, 1, true); tick();
    ok('a PS5 pad in its own order still jukes on cross', p.a && labelFor('a') === '✕', labelFor('a')); set(raw, 1, false); tick();
    ok('a hat at rest does not move him', p.mag === 0, p.mag);
    raw.axes[9] = -1; tick(); ok('and up is up', p.moveY > 0.9 && Math.abs(p.moveX) < 0.01, `${p.moveX}, ${p.moveY}`);
    raw.axes[9] = 3 / 7; tick(); ok('and down-left is down-left', p.moveX < -0.5 && p.moveY < -0.5, `${p.moveX}, ${p.moveY}`);

    // --- a Steam Controller, read directly. The first report is one a real 28DE:1302 sent. ----
    const report = (set) => { const v = new DataView(new ArrayBuffer(53)); v.setUint32(1, 0x30000000, true); set?.(v); return v; };
    const rest = decode(0x42, report((v) => { v.setInt16(9, 312, true); v.setInt16(11, 72, true); }));
    ok('a Steam Controller at rest presses nothing', rest.buttons.every((q) => !q.pressed) && Math.abs(rest.axes[0]) < 0.02);
    const st = fake(90, 'Steam Controller (Vendor: 28de Product: 1302)');
    fresh(st);
    const steam = (set) => { Object.assign(st, decode(0x42, report(set))); tick(); };
    steam((v) => v.setUint32(1, 0x4, true)); ok('its X dives and is called X', p.b && !p.a && labelFor('b') === 'X', labelFor('b'));
    steam((v) => v.setUint32(1, 0x40, true)); ok('its MENU pauses', p.pausePressed);
    steam((v) => v.setInt16(7, 32767, true)); ok('its right trigger is turbo', p.turbo);
    steam((v) => v.setInt16(11, 32767, true)); ok('and up is up', p.moveY > 0.9, p.moveY);
    ok('it names its back buttons', buttonName(st, 18) === 'L4' && buttonName(st, 21) === 'R5');
    ok('its other reports are ignored', decode(0x43, report()) === null);
    steam();

    // --- whose is it ---------------------------------------------------------------------------
    const a = fake(0, 'Xbox one');
    const b = fake(1, 'Xbox two');
    fresh(a, b); set(b, 0, true); tick();
    ok('alone, any controller plays', p.a); set(b, 0, false); tick(20);
    set(a, 0, true); tick(12); set(a, 0, false); tick(20); setPadSplit(true);
    ok('the first to press is player one', seatOf(1) === 0 && seatOf(0) === 1, `${seatOf(0)}, ${seatOf(1)}`);
    set(a, 0, true); tick();
    ok('in two player each drives only their own', pad(1).a && !pad(0).a); set(a, 0, false); tick();
    toggleSwap(); set(a, 0, true); tick(); ok('SWAP trades them', pad(0).a && !pad(1).a); set(a, 0, false); toggleSwap(); tick();
    fresh(a, b);
    for (let k = 0; k < 4; k++) { set(a, 0, true); tick(); set(b, 0, true); tick(4); set(a, 0, false); set(b, 0, false); tick(20); }
    ok("Steam's second copy of one controller is not a second player", seatOf(0) === 0 && seatOf(1) === -1, `${seatOf(0)}, ${seatOf(1)}`);

    // --- changing them -------------------------------------------------------------------------
    fresh(x);
    bindButton(x, 'a', 2); set(x, 2, true); tick();
    ok('a button can be given a new job', p.a && !p.b);
    ok('and the job it had gets the old button', bindingsFor(x).b.includes(0), bindingsFor(x).b); set(x, 2, false); tick();
    loadBindings(); ok('it is remembered', bindingsFor(x).a[0] === 2);
    resetBindings(); ok('and can be undone', bindingsFor(x).a[0] === 0);

    let got = null;
    captureNext((g) => { got = g; });
    tick(2); set(x, 3, true); tick();
    ok('the page hears one press', got?.button === 3, JSON.stringify(got?.button));
    ok('and nothing else does', !p.start && !p.startPressed); set(x, 3, false); tick(3);

    bindKey('b', 'Escape');
    let stopped = false;
    type('keydown', 'Escape'); tick(); stopped = p.b; type('keyup', 'Escape'); tick();
    ok('a key a Steam Controller sends can be a button', stopped);
    ok('the movement keys cannot be taken', bindKey('b', 'ArrowUp') === false);
    bindKey('a', 'Enter'); type('keydown', 'Enter'); tick();
    ok('and a key with a new job drops its old one', p.a && !p.start); type('keyup', 'Enter'); tick();
  } finally {
    list = []; tick(3); setPadSplit(false);
    if (real) Object.defineProperty(navigator, 'getGamepads', real); else delete navigator.getGamepads;
    if (had === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, had);
    loadBindings();
  }
  const fails = results.filter((r) => !r.pass);
  return { pass: !fails.length, passed: results.length - fails.length, total: results.length, fails, results };
}

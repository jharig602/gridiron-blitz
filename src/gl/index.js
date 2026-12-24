import { createScene } from './scene.js';
import { drawField } from '../game/field.js';
import { FIELD, VIEW_W, VIEW_H } from '../tuning.js';

/**
 * The door to the 3D renderer, and the GRAPHICS setting.
 *
 * `HIGH` and `LOW` are the same renderer with and without the expensive parts. `CLASSIC` is the 2D
 * one, which is also what anybody gets whose browser has no WebGL2 — so nothing here may ever be
 * the only way to see the game.
 */

const KEY = 'gridiron-graphics-mode';
const MODES = ['high', 'low', 'classic'];
export const GRAPHICS_LABEL = { high: '3D HIGH', low: '3D LOW', classic: 'CLASSIC 2D' };

let mode = 'high';
try { const v = localStorage.getItem(KEY); if (MODES.includes(v)) mode = v; } catch { /* private mode */ }

let scene;             // undefined until first asked for; null when it cannot be had
let tries = 0;

export const graphicsMode = () => mode;
export const graphicsAvailable = () => scene !== null;
export function setGraphics(m, chosen = true) {
  if (!MODES.includes(m)) return;
  mode = m;
  if (scene && m !== 'classic') scene.renderer.setQuality(m);
  // Only a choice is remembered. A drop the game made for itself is for tonight.
  if (chosen) try { localStorage.setItem(KEY, m); } catch { /* fine */ }
}
export function cycleGraphics(dir = 1) {
  setGraphics(MODES[(MODES.indexOf(mode) + dir + MODES.length) % MODES.length]);
}

/** The live 3D scene, or null if we are drawing in 2D. */
export function scene3d() {
  if (mode === 'classic') return null;
  if (scene && scene.lost()) {
    // The GPU went away (sleep, driver update). Play on in 2D and build a new one.
    if (tries++ < 3) scene = undefined; else scene = null;
  }
  if (scene === undefined) {
    try { scene = createScene(mode); } catch (err) { console.error('3D renderer failed, using 2D:', err); scene = null; }
  }
  return scene;
}

/** Match the 3D picture to the pixels it will actually be shown at. */
export function sizeScene(w, h) {
  if (scene) scene.renderer.resize(w, h);
}

/**
 * The stadium with nobody playing in it — behind the title and every menu. A slow crane shot in 3D;
 * the old sweep down the field in 2D.
 */
export function drawBackdrop(ctx, cam, state) {
  const s = scene3d();
  if (!s) { drawField(ctx, cam, state); return; }
  const t = state.time;
  const a = t * 0.045;
  const cx = FIELD.WIDTH / 2;
  const eye = [cx + Math.sin(a) * 33, 50 - Math.cos(a) * 62, 13 + Math.sin(t * 0.07) * 5];
  const at = [cx + Math.sin(a + 0.9) * 6, 50 + Math.cos(a) * 6, 3];
  state.hype = Math.max(state.hype || 0, 0.85);
  s.draw(state, { cam: { type: 'tv', eye, at, fov: 0.85 }, people: false });
  ctx.drawImage(s.canvas, 0, 0, VIEW_W, VIEW_H);
}

/**
 * Drop to LOW by itself on a machine that cannot keep up, once, and say so.
 *
 * It asks the GPU how long a picture took, not the clock how long a frame was: a throttled window
 * or a 30Hz TV has long frames on the fastest machine there is. Without a GPU timer it does nothing.
 */
export function watchSpeed() {
  if (mode !== 'high' || !scene || document.hidden) return false;
  if (scene.renderer.gpuSamples > 40 && scene.renderer.gpuMs > 21) { setGraphics('low', false); return true; }
  return false;
}

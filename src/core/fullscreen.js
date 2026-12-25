/**
 * FULL SCREEN, from inside the game. F11 works too, but it is the browser's and a TV box, a phone or a
 * streaming app has none. A browser only allows this straight after a key or a click.
 */
const el = document.documentElement;
const current = () => document.fullscreenElement || document.webkitFullscreenElement || null;
const ask = el.requestFullscreen || el.webkitRequestFullscreen;
/** Opened from an icon on a home screen, there are no bars to get rid of. */
const asApp = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;

/** F11 tells the page nothing, so go by the size. A phone has no F11, and its sizes are not to be trusted. */
const byF11 = () => !navigator.maxTouchPoints && window.innerWidth >= screen.width && window.innerHeight >= screen.height;

export const isFullscreen = () => !!current() || asApp() || byF11();

export async function toggleFullscreen() {
  // An iPhone lets no page do this. Say what does work instead of doing nothing.
  if (!ask) { document.getElementById('app-tip')?.toggleAttribute('hidden', asApp()); return; }
  try {
    if (current()) { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    await ask.call(el, { navigationUI: 'hide' });
  } catch { return; /* refused. F11 is still there. */ }
  // A phone held upright turns the game sideways. A desktop refuses, and has no need to.
  try { await screen.orientation?.lock?.('landscape'); } catch { /* it stays as it is held */ }
  // ESC is pause here. Without this the browser takes it to leave full screen; with it, a tap
  // pauses and HOLDING it leaves. Not every browser has it, and then ESC simply does both.
  try { await navigator.keyboard?.lock?.(['Escape']); } catch { /* the same */ }
}

/** The button at the top right. It is there whenever there are bars to be rid of, and gone once there are not. */
export function showFullscreenButton() {
  const b = document.getElementById('full');
  const tip = document.getElementById('app-tip');
  if (!b) return;
  const look = () => { b.hidden = isFullscreen(); };
  b.addEventListener('click', () => { b.blur(); toggleFullscreen(); });
  tip?.addEventListener('click', () => { tip.hidden = true; });
  for (const name of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(name, look);
  window.addEventListener('resize', look);
  look();
}

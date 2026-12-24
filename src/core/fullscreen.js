/**
 * FULL SCREEN, from inside the game. F11 works too, but it is the browser's and a TV box or a
 * streaming app often never sees it. A browser only allows this straight after a key or a click.
 */
export const isFullscreen = () => !!document.fullscreenElement
  || (window.innerWidth >= screen.width && window.innerHeight >= screen.height);

export async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) { await document.exitFullscreen(); return; }
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    // ESC is pause here. Without this the browser takes it to leave full screen; with it, a tap
    // pauses and HOLDING it leaves. Not every browser has it, and then ESC simply does both.
    await navigator.keyboard?.lock?.(['Escape']);
  } catch { /* refused. F11 is still there. */ }
}

/**
 * DEV ONLY. Contact sheets of the 3D renderer: step the game a frame at a time and lay the pictures
 * out in a grid, so motion can be judged from one still. Loaded by hand from the console:
 *
 *   const s = await (await import('/src/debug/glsheet.js')).sheet();
 *   s.until(() => GAME.state.game.phase === 'live'); s.grid(4, 3, 4, s.on('carrier'))
 */
export async function sheet() {
  const G = window.GAME;
  G.announcer.stop();
  G.loop.stop();
  const { createScene } = await import('../gl/scene.js');
  const S = window.__sheetScene || (window.__sheetScene = createScene('high'));
  const out = document.createElement('canvas');
  out.style.cssText = 'position:fixed;left:0;top:0;width:1280px;height:720px;z-index:99;max-width:none;max-height:none;box-shadow:none';
  document.querySelectorAll('.glsheet').forEach((n) => n.remove());
  out.className = 'glsheet';
  out.width = 1280;
  out.height = 720;
  document.body.appendChild(out);
  const c = out.getContext('2d');
  const st = G.state;
  const A = {
    S,
    tick(n = 1, cam = null) {
      for (let i = 0; i < n; i++) {
        window.DBG.fast(1 / 60);
        for (const e of st.entities) { e.dx = e.x; e.dy = e.y; e.dz = e.z; }
        const b = st.ball;
        b.dx = b.x; b.dy = b.y; b.dz = b.z;
        S.renderer.resize(1280, 720);
        S.draw(st, cam ? cam() : {});
      }
    },
    until(f, max = 5000) { let i = 0; while (i < max && !f()) { this.tick(1); i++; } return i < max; },
    /** Follow a body, or the ball, from the side. */
    on: (who, dist = 7, z = 1.8, side = 1) => () => {
      const e = who === 'ball' ? st.ball : who === 'carrier' ? st.ball.carrier || st.ball : who;
      return { cam: { type: 'tv', eye: [e.dx + dist * side, e.dy - dist * 0.35, z], at: [e.dx, e.dy, 1 + (e.dz || 0) * 0.4], fov: 0.6 }, mood: 'night' };
    },
    grid(cols, rows, step, cam = null) {
      const w = 1280 / cols, h = 720 / rows;
      for (let i = 0; i < cols * rows; i++) {
        this.tick(step, cam);
        const sw = 1280, sh = 720;
        c.drawImage(S.canvas, 0, 0, sw, sh, (i % cols) * w, Math.floor(i / cols) * h, w - 2, h - 2);
      }
      return `${st.game.phase} err ${S.renderer.gl.getError()}`;
    },
    one(cam = null) { return this.grid(1, 1, 1, cam); },
  };
  return A;
}

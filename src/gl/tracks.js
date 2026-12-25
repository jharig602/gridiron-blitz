/**
 * WHAT THE GAME LEAVES IN THE GROUND. One number for every tenth of a yard: how trodden it is. A
 * cleat presses a dab in, a man sliding plows a trench, and snow slowly fills them back in. The turf
 * shader reads it: green showing through snow, mud through wet grass, a scuff on a dry field.
 *
 * The offense always drives the same way on screen, so the field turns round when the ball changes
 * hands. `flip` turns this round with it, and a trench stays at the end where it was dug.
 */
export const TRACK = { x0: -6, y0: -14, w: 65.6, h: 128, px: 10 };
const W = Math.round(TRACK.w * TRACK.px);
const H = TRACK.h * TRACK.px;

export function createTracks(gl) {
  const data = new Uint8Array(W * H);
  const tex = gl.createTexture();
  const bind = () => { gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); };
  const done = () => { gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.activeTexture(gl.TEXTURE0); };
  bind();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, W, H, 0, gl.RED, gl.UNSIGNED_BYTE, data);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  done();
  // The part that has changed since it was last sent.
  let box = null;
  let row = 0;
  let owed = 0;
  const T = {
    tex, flip: false,
    clear() { data.fill(0); box = [0, 0, W, H]; T.flip = false; },
    /** Press a dab `r` yards wide and `long` yards long, pointing along (dx, dy), `depth` 0..1 deep. */
    press(x, y, r, long, dx, dy, depth) {
      const L = Math.hypot(dx, dy) || 1;
      const [ux, uy] = [dx / L, (T.flip ? -dy : dy) / L];
      const px = (x - TRACK.x0) * TRACK.px;
      const py = ((T.flip ? 100 - y : y) - TRACK.y0) * TRACK.px;
      const [a, b] = [Math.max(0.55, r * TRACK.px), Math.max(0.55, long * TRACK.px)];
      const R = Math.ceil(Math.max(a, b)) + 1;
      const [x0, y0, x1, y1] = [Math.max(0, Math.floor(px - R)), Math.max(0, Math.floor(py - R)), Math.min(W, Math.ceil(px + R) + 1), Math.min(H, Math.ceil(py + R) + 1)];
      if (x0 >= x1 || y0 >= y1) return;
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
        const ex = i + 0.5 - px, ey = j + 0.5 - py;
        const v = Math.hypot((ex * uy - ey * ux) / a, (ex * ux + ey * uy) / b);
        if (v >= 1.35) continue;
        const o = j * W + i;
        data[o] = Math.min(255, data[o] + 255 * depth * Math.min(1, (1.35 - v) / 0.7));
      }
      box = box ? [Math.min(box[0], x0), Math.min(box[1], y0), Math.max(box[2], x1), Math.max(box[3], y1)] : [x0, y0, x1, y1];
    },
    /** Once a frame: let the snow fill things in, a few rows at a time, and send what changed. */
    step(dt, fill) {
      owed += dt * fill * H;
      const n = Math.min(24, Math.floor(owed));
      if (n > 0) {
        owed -= n;
        for (let i = 0; i < n; i++) { const o = row * W; for (let q = o; q < o + W; q++) if (data[q]) data[q]--; row = (row + 1) % H; }
        const lo = Math.max(0, row - n);
        box = box ? [0, Math.min(box[1], lo), W, Math.max(box[3], Math.max(row, lo + 1))] : [0, lo, W, Math.max(row, lo + 1)];
      }
      if (!box) return;
      const [x0, y0, x1, y1] = box;
      box = null;
      bind();
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, W);
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0);
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, x1 - x0, y1 - y0, gl.RED, gl.UNSIGNED_BYTE, data);
      done();
    },
  };
  return T;
}

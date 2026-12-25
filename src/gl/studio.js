import { FIELD } from '../tuning.js';
import { TEAMS } from '../data/teams.js';
import { lerp, clamp } from '../core/mathx.js';
import { PropBuilder } from './mesh.js';
import { createRig, animateCivilian, solve } from './skeleton.js';
import { dressCivilian, rgb01 } from './scene.js';
import { onAir } from '../data/crews.js';
import { drawMark, lum } from './paint.js';
import { createPlayback } from './replay.js';

/**
 * THE HALFTIME DESK. The crew on a stage at midfield, with the stadium going
 * on behind them. Draws whichever line of the show is being spoken: who is talking, who is
 * listening, which camera is on, and the replay if the line has one.
 */

const C = [FIELD.WIDTH / 2, 44];
const SEAT = { pbp: -0.92, color: 0.92 };
const FLOOR = 0.34;

/** Somebody from data/crews.js, dressed for television. */
function castOf(look) {
  const hair = { bald: [], long: ['hair_short', 'hair_long'], cap: ['cap'], swept: ['hair_short', 'hair_swept'], slick: ['hair_short'] }[look.style] || ['hair_short'];
  return {
    outfit: 'suit', main: look.suit, second: look.shirt, tie: look.tie || look.shirt, pants: look.suit, skin: look.skin, hair: look.hair, cap: '#3f5d3a',
    parts: [...hair, ...(look.beard ? ['moustache', 'beard'] : []), ...(look.glasses ? ['glasses'] : [])],
  };
}

function buildSet(home) {
  const t = TEAMS[home];
  const main = rgb01(lum(t.color) > 0.03 ? t.color : t.accent).map((k) => k * k);
  const glow = main.map((k) => 0.35 + k * 2.2);
  const b = new PropBuilder();
  const box = (x0, y0, z0, x1, y1, z1, c) => b.box([C[0] + x0, C[1] + y0, z0], [C[0] + x1, C[1] + y1, z1], c);
  const dark = [0.035, 0.04, 0.055];
  // Stage, with a lit edge.
  box(-4.4, -2.5, 0, 4.4, 2.9, FLOOR, dark);
  box(-4.42, -2.53, FLOOR - 0.1, 4.42, -2.5, FLOOR - 0.04, glow);
  // Desk: a bowed front, a pale top, a light under the lip.
  const N = 9;
  for (let i = 0; i < N; i++) {
    const at = (k) => { const u = (k / N) * 2 - 1; return [C[0] + u * 2.05, C[1] - 0.78 + u * u * 0.34]; };
    const [p, q] = [at(i), at(i + 1)];
    const f = (e, z, d = 0) => [e[0], e[1] - d, FLOOR + z];
    b.quad(f(p, 0.04), f(q, 0.04), f(q, 0.82), f(p, 0.82), [0.05, 0.06, 0.085]);
    b.quad(f(p, 0.74, 0.03), f(q, 0.74, 0.03), f(q, 0.79, 0.03), f(p, 0.79, 0.03), glow);
    b.quad(f(p, 0.84, 0.07), f(q, 0.84, 0.07), f(q, 0.9, 0.07), f(p, 0.9, 0.07), [0.62, 0.62, 0.6]);
    b.quad(f(p, 0.9, 0.07), f(q, 0.9, 0.07), [q[0], C[1] - 0.02, FLOOR + 0.9], [p[0], C[1] - 0.02, FLOOR + 0.9], [0.5, 0.5, 0.49]);
    b.quad(f(p, 0.84, 0.07), f(q, 0.84, 0.07), f(q, 0.82), f(p, 0.82), dark);
  }
  // Notes, a mug each, a football between them.
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) box(s * 0.92 - 0.16 + k * 0.03, -0.52 + k * 0.02, FLOOR + 0.901 + k * 0.004, s * 0.92 + 0.13 + k * 0.03, -0.26 + k * 0.02, FLOOR + 0.904 + k * 0.004, [0.82, 0.82, 0.8]);
    b.tube([[C[0] + s * 1.42, C[1] - 0.34, FLOOR + 0.9], [C[0] + s * 1.42, C[1] - 0.34, FLOOR + 1.04]], 0.055, s < 0 ? [0.8, 0.8, 0.78] : main.map((k) => 0.1 + k), 14);
    // A chair back behind each man.
    box(s * 0.92 - 0.27, 0.34, FLOOR + 0.6, s * 0.92 + 0.27, 0.42, FLOOR + 1.42, [0.025, 0.025, 0.03]);
  }
  // The frame round the screen, and a light tower either side of it.
  box(-3.3, 2.0, FLOOR + 0.35, 3.3, 2.2, FLOOR + 2.62, dark);
  box(-3.36, 1.97, FLOOR + 2.58, 3.36, 2.0, FLOOR + 2.64, glow);
  for (const s of [-1, 1]) {
    box(s * 3.75 - 0.22, 1.7, 0, s * 3.75 + 0.22, 2.1, FLOOR + 3.1, dark);
    box(s * 3.75 - 0.13, 1.66, FLOOR + 0.2, s * 3.75 + 0.13, 1.7, FLOOR + 2.95, glow);
  }
  return b.build();
}

const quadAt = (x0, x1, y, z0, z1) => {
  const p = (x, z, u, v) => [C[0] + x, C[1] + y, z, u, v];
  return new Float32Array([...p(x0, z0, 0, 1), ...p(x1, z0, 1, 1), ...p(x1, z1, 1, 0), ...p(x0, z0, 0, 1), ...p(x1, z1, 1, 0), ...p(x0, z1, 0, 0)]);
};

/** What is on the screen behind them. The readable graphics are the HUD's; this is the set. */
function paintWall(x, w, h, teams, score, t) {
  const [a, b] = teams.map((i) => TEAMS[i]);
  const g = x.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, a.endzone);
  g.addColorStop(0.46, '#0a1020');
  g.addColorStop(0.54, '#0a1020');
  g.addColorStop(1, b.endzone);
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  x.save();
  x.globalAlpha = 0.16;
  x.fillStyle = '#fff';
  for (let i = -2; i < 14; i++) {
    const at = i * 110 + ((t * 26) % 110);
    x.beginPath();
    x.moveTo(at, h); x.lineTo(at + 120, 0); x.lineTo(at + 146, 0); x.lineTo(at + 26, h);
    x.fill();
  }
  x.restore();
  teams.forEach((ti, i) => {
    const c = TEAMS[ti];
    const cx = i ? w - 132 : 132;
    drawMark(x, ti, cx, h * 0.4, 84, c.accent, lum(c.color) > 0.12 ? c.color : '#e9e9e4');
    x.fillStyle = '#fff';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = '900 82px "Arial Black", Impact, sans-serif';
    x.fillText(String(score[i]), cx, h * 0.82);
  });
  x.fillStyle = '#ffd23f';
  x.font = 'italic 900 84px "Arial Black", Impact, sans-serif';
  x.fillText('HALFTIME', w / 2, h * 0.24, 520);
}

export function createStudio(scene) {
  const R = scene.renderer;
  let set = null;
  let setFor = -1;
  const wall = document.createElement('canvas');
  wall.width = 1024;
  wall.height = 356;
  const wx = wall.getContext('2d');
  const wallTex = R.image(wall);
  const wallMesh = R.quads(quadAt(-3.2, 3.2, 1.98, FLOOR + 0.42, FLOOR + 2.55));
  const sign = document.createElement('canvas');
  sign.width = 1024;
  sign.height = 170;
  const sx = sign.getContext('2d');
  sx.fillStyle = '#0b1120';
  sx.fillRect(0, 0, 1024, 170);
  sx.fillStyle = '#ffd23f';
  sx.font = 'italic 900 92px "Arial Black", Impact, sans-serif';
  sx.textAlign = 'center';
  sx.textBaseline = 'middle';
  sx.fillText('GRIDIRON BLITZ', 512, 90, 960);
  const signTex = R.image(sign);
  const signMesh = R.quads(quadAt(-1.1, 1.1, -0.8, FLOOR + 0.2, FLOOR + 0.58));
  let wallT = -9;

  let seated = null;
  const men = ['pbp', 'color'].map((id, i) => ({ id, rig: createRig(i * 3.1 + 0.7), d: null, w: 1, talk: 0, look: 0, blink: 2 + i, x: SEAT[id] }));
  let pb = null;
  let pbId = null;
  let shot = 'wide';
  let shotLine = -2;
  let angle = 0;

  return {
    /** How much longer the replay on screen needs before it has shown what it came to show. */
    replayLeft: () => (pb && angle === 0 ? Math.max(0, pb.length - pb.s) : 0),

    draw(state, ht, dt, mouth) {
      const line = ht.script[ht.i];
      // --- a replay, if this line is talking over one ---------------------------------------------
      const clip = line?.clip != null ? state.tape.clips.find((c) => c.id === line.clip) || ht.reels?.find((c) => c.id === line.clip) : null;
      if (clip) {
        if (pbId !== clip.id) { pb = createPlayback(clip); pb.s = 0; pbId = clip.id; angle = 0; ht.wipe = 0; }
        pb.s += dt;
        if (pb.s > pb.length + 0.25) { pb.s = angle === 0 ? pb.length * 0.25 : 0; angle = 1 - angle; pb.lastT = null; ht.wipe = 0; }
        ht.replay = { kind: clip.kind, slow: Math.abs((pb.lastT ?? 0) - clip.mark) < 0.7, angle, away: clip.matchup ? clip : null };
        shotLine = -2;
        return scene.drawReplay(state, pb, Math.min(pb.s, pb.length), angle, dt);
      }
      if (pb) { pb = null; pbId = null; ht.wipe = 0; }
      ht.replay = null;

      // --- the set ----------------------------------------------------------------------------------
      const [home, away] = state.matchup;
      if (setFor !== home) { setFor = home; set = R.props(buildSet(home)); }
      wallT += dt;
      if (wallT > 0.07 || wallT < 0) { wallT = 0; paintWall(wx, 1024, 356, [home, away], ht.board.score, performance.now() / 1000); R.fillTex(wallTex, wall); }

      // --- the two of them --------------------------------------------------------------------------
      const speaking = line && ht.speaking ? line.seat : null;
      const people = [];
      if (seated !== onAir.crew) {
        seated = onAir.crew;
        for (const m of men) { m.w = seated[m.id].look.w; m.d = dressCivilian(castOf(seated[m.id].look)); }
      }
      for (const m of men) {
        const on = speaking === m.id;
        m.talk = lerp(m.talk, on ? 1 : 0, Math.min(1, dt * 7));
        // The man talking plays to the camera and glances across; the other one watches him.
        const other = m.id === 'pbp' ? 1 : -1;
        const glance = on ? (Math.sin(ht.t * 0.9 + m.x) > 0.55 ? 0.75 : 0.12) : speaking ? 0.85 : 0.1;
        m.look = lerp(m.look, glance * other, Math.min(1, dt * 5));
        animateCivilian(m.rig, 'seated', dt, { heading: Math.PI, talk: m.talk, look: m.look, nod: !on && speaking && ht.lineT % 3.4 < 0.7 ? 1 : 0 });
        solve(m.rig, { x: C[0] + m.x, y: C[1] + 0.15, z: FLOOR, height: 1.9 + m.w * 0.08, girth: m.w, head: 1.0 + m.w * 0.06 });
        m.blink -= dt;
        if (m.blink < -0.12) m.blink = 1.6 + Math.random() * 3.6;
        const open = on ? clamp(mouth, 0, 1) : 0;
        people.push(scene.personOf(m.rig, 'civ', m.d, (l) => { l[23 * 4] = open; l[23 * 4 + 2] = m.blink < 0 ? 1 : 0; }));
      }

      // --- which camera ------------------------------------------------------------------------------
      if (shotLine !== ht.i) {
        const was = shot;
        shotLine = ht.i;
        const graphic = line?.show && line.show !== 'score';
        shot = !line || ht.i === 0 ? 'wide' : graphic ? line.seat : ht.i % 4 === 3 ? 'two' : line.seat;
        if (was !== shot || !line) ht.shotT = 0;
      }
      ht.shotT = (ht.shotT ?? 0) + dt;
      const p = ht.shotT;
      ht.shot = shot;
      let eye;
      let at;
      let fov;
      if (shot === 'wide') {
        const k = 1 - Math.exp(-p * 0.42);
        eye = [C[0] + lerp(6, 1.0, k), C[1] - lerp(15, 6.4, k), lerp(5.6, 2.25, k)];
        at = [C[0], C[1], lerp(2.4, 1.55, k)];
        fov = 0.66;
      } else if (shot === 'two') {
        eye = [C[0] + Math.sin(p * 0.15) * 0.3, C[1] - 4.5 + p * 0.03, 2.03];
        at = [C[0], C[1], 1.57];
        fov = 0.58;
      } else {
        const s = shot === 'pbp' ? -1 : 1;
        // He sits in his own third of the picture and leaves the other two for the graphic.
        eye = [C[0] + s * 0.34, C[1] - 3.4 + Math.min(p, 9) * 0.035, 1.95];
        at = [C[0] + s * 0.36, C[1], 1.73];
        fov = 0.47;
      }

      return scene.draw(state, {
        cam: { type: 'tv', eye, at, fov }, people: false, extras: false, time: state.time,
        view(v) {
          v.people = people;
          v.ball = { p: [C[0], C[1] - 0.36, FLOOR + 0.992], a: [1, 0.25, 0], roll: 0.6, size: 0.3 };
          v.extra = [
            { kind: 'prop', mesh: set, gloss: 0.55 },
            { kind: 'screen', mesh: wallMesh, tex: wallTex, glow: 0.95 },
            { kind: 'screen', mesh: signMesh, tex: signTex, glow: 1.1 },
          ];
          v.dim = 0.52;
          v.sun = [0.34, -0.8, 0.36];
          v.fill = [-0.62, -0.62, 0.3];
          v.lines = [-99, -99, 0, 0];
          v.focus = [C[0], C[1], 0];
          v.shadowSpan = 6;
          v.crowd = 0.3;
        },
      });
    },
    reset() { pb = null; pbId = null; shotLine = -2; shot = 'wide'; },
  };
}

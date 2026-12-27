import { haveBadges } from '../ui/art.js';
import { CAM, VIEW_W, VIEW_H, FIELD, WEATHER } from '../tuning.js';
import * as SH from './shaders.js';
import { mul, perspective, lookAt, ortho, norm, cross } from './mat.js';
import { buildPlayer, buildCivilian, buildBall, STRIDE } from './mesh.js';
import { BONE_TEXELS } from './skeleton.js';
import { digitAtlas, markAtlas, fieldPaint, ribbon, wallPaint, createBoard, createCaption, signAtlas } from './paint.js';
import { createTracks, TRACK } from './tracks.js';
import { buildGlass, GLASS_Y, buildBowl, buildScreens, buildCrowd, buildPost, fanMesh, lightRig, SKY_DOME, landOf, OPEN_END, moodOf, nightness, lampAt, RIM, buildSigns, SIGN_GRID } from './world.js';

/**
 * THE 3D RENDERER. Draws one VIEW — a camera, some posed people, a ball, some sprites — into its own
 * canvas, which the game then puts under its 2D graphics. It knows nothing about football state;
 * gl/scene.js turns the game into a view.
 *
 * Raw WebGL2. `createRenderer()` returns null where there is none, and the game falls back to the
 * 2D sprites.
 */

export const LOOK_TEXELS = 27;
const TEX_W = BONE_TEXELS + LOOK_TEXELS;
const MAX_PEOPLE = 96;
const MAX_SPRITES = 2600;
const SHADOW = 2048;

/**
 * The gameplay camera as a matrix. This is camera.project() EXACTLY, not something like it: same
 * focal length, same off-centre horizon. DBG.validate() holds the two together, because the badges
 * and rings drawn in 2D over the top are only in the right place if they agree.
 */
export function gameMatrix(cam) {
  const n = 2;
  const f = 420;
  const F = CAM.FOCAL;
  const X = (2 * F) / VIEW_W;
  const Y = (2 * F) / VIEW_H;
  const hz = 1 - (2 * CAM.HORIZON) / VIEW_H;
  const A = (f + n) / (f - n);
  const Bz = (-2 * f * n) / (f - n);
  const sx = (2 * (cam.shakeX || 0)) / VIEW_W;
  const sy = (-2 * (cam.shakeY || 0)) / VIEW_H;
  const back = CAM.BACK - cam.y;
  // Rows: x = X(x-cx) + sx*d ; y = (hz+sy)*d - Y(H - z) ; z = A*d + B ; w = d,  with d = y + back.
  return new Float32Array([
    X, 0, 0, 0,
    sx, hz + sy, A, 1,
    0, Y, 0, 0,
    -X * cam.x + sx * back, (hz + sy) * back - Y * CAM.HEIGHT, A * back + Bz, back,
  ]);
}

/** How dark the shadow of a cloud is as it goes over. Fog hides it, and gives it back. */
const shadeOf = (w) => (w.kind === 'clear' ? 0.5 : w.kind === 'clouds' ? 0.62 - 0.35 * w.amount : w.kind === 'fog' ? shadeOf(w.under || { kind: 'clear' }) * (1 - Math.min(1, w.amount * 2.2)) : 0);

/** Lightning: the whole bowl goes white for a blink, and the shadows with it. */
function lightning(M, f) {
  if (!f) return M;
  const lift = (c, k) => [c[0] + 0.8 * k, c[1] + 0.9 * k, c[2] + 1.15 * k];
  return { ...M, sky: lift(M.sky, f * 1.1), fillCol: lift(M.fillCol, f * 1.6), crowd: lift(M.crowd, f * 0.5), top: lift(M.top, f * 0.3), mid: lift(M.mid, f * 0.4), low: lift(M.low, f * 0.45), fog: [...lift(M.fog, f * 0.22), M.fog[3]] };
}

/** A gust in a blizzard: for a second or two there is hardly anything there. */
function gusting(M, air, mood) {
  if (!air.gust || air.kind !== 'snow') return M;
  const w = air.white || 0;
  const lit = nightness(mood);
  const pale = [0.56 - 0.26 * lit, 0.59 - 0.265 * lit, 0.64 - 0.27 * lit];
  const thick = Math.min(WEATHER.WHITE_AIR, M.fog[3] * (1 + 1.1 * air.gust * air.amount));
  return { ...M, fog: [...pale.map((q, i) => M.fog[i] + (q - M.fog[i]) * w * 0.85), thick + (WEATHER.WHITE_AIR - thick) * w] };
}

export function createRenderer(quality = 'high') {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;

  // --- programs ----------------------------------------------------------------------------------
  const ATTR = { aPos: 0, aNrm: 1, aMat: 2, aBone: 3, aW: 4, aSlot: 5, aCol: 6, aUv: 7, aFan: 8, aLook: 9, aAt: 10, aKind: 11 };
  const make = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`shader: ${gl.getShaderInfoLog(s)}`);
      gl.attachShader(p, s);
    }
    for (const [n, i] of Object.entries(ATTR)) gl.bindAttribLocation(p, i, n);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`link: ${gl.getProgramInfoLog(p)}`);
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const inf = gl.getActiveUniform(p, i);
      u[inf.name] = { loc: gl.getUniformLocation(p, inf.name), type: inf.type };
    }
    return { p, u };
  };
  const set = (prog, vals) => {
    for (const k in vals) {
      const e = prog.u[k];
      if (!e) continue;
      const v = vals[k];
      switch (e.type) {
        case gl.FLOAT: gl.uniform1f(e.loc, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(e.loc, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(e.loc, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(e.loc, v); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(e.loc, false, v); break;
        default: gl.uniform1i(e.loc, v);
      }
    }
  };
  let P;
  try {
    P = {
      ink: make(SH.INK_VS, SH.INK_FS), person: make(SH.PERSON_VS, SH.PERSON_FS), personZ: make(SH.PERSON_SHADOW_VS, SH.DEPTH_FS),
      field: make(SH.FIELD_VS, SH.FIELD_FS), prop: make(SH.PROP_VS, SH.PROP_FS), propZ: make(SH.PROP_VS, SH.DEPTH_FS),
      ball: make(SH.PROP_VS, SH.BALL_FS), screen: make(SH.SCREEN_VS, SH.SCREEN_FS), crowd: make(SH.CROWD_VS, SH.CROWD_FS),
      sky: make(SH.SKY_VS, SH.SKY_FS), sprite: make(SH.SPRITE_VS, SH.SPRITE_FS), fall: make(SH.FALL_VS, SH.FALL_FS), glass: make(SH.PROP_VS, SH.GLASS_FS),
    };
  } catch (err) {
    console.error('3D renderer unavailable:', err);
    return null;
  }

  // --- buffers -----------------------------------------------------------------------------------
  const buf = (data, usage = gl.STATIC_DRAW, target = gl.ARRAY_BUFFER) => {
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    gl.bufferData(target, data, usage);
    return b;
  };
  const vao = (fn) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); fn(); gl.bindVertexArray(null); return a; };
  const attr = (name, size, stride, off, div = 0) => {
    gl.enableVertexAttribArray(ATTR[name]);
    gl.vertexAttribPointer(ATTR[name], size, gl.FLOAT, false, stride * 4, off * 4);
    if (div) gl.vertexAttribDivisor(ATTR[name], div);
  };

  const slots = buf(new Float32Array(MAX_PEOPLE * 12), gl.DYNAMIC_DRAW);
  const skinned = (m) => {
    const vb = buf(m.data);
    const ib = buf(m.index, gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER);
    const a = vao(() => {
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      attr('aPos', 3, STRIDE, 0); attr('aNrm', 3, STRIDE, 3); attr('aMat', 1, STRIDE, 6); attr('aBone', 2, STRIDE, 7); attr('aW', 1, STRIDE, 9);
      gl.bindBuffer(gl.ARRAY_BUFFER, slots);
      attr('aSlot', 1, 1, 0, 1);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    });
    return { vao: a, ranges: m.ranges, verts: m.verts };
  };
  const props = (data) => {
    const vb = buf(data);
    return { n: data.length / 9, vao: vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, vb); attr('aPos', 3, 9, 0); attr('aNrm', 3, 9, 3); attr('aCol', 3, 9, 6); }) };
  };
  const quads = (data) => {
    const vb = buf(data);
    return { n: data.length / 5, vb, vao: vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, vb); attr('aPos', 3, 5, 0); attr('aUv', 2, 5, 3); }) };
  };

  const meshes = { player: skinned(buildPlayer()), civ: skinned(buildCivilian()) };
  const post = props(buildPost());
  // Three buildings: a bowl with a roof on it (false), one with an open end (true), and one behind 'glass'. Each made the first time it is needed.
  const built = {};
  const building = (open) => (built[open] ||= (() => {
    const glass = open === 'glass';
    const w = buildBowl(!!open, glass);
    const q = buildScreens(!!open);
    return {
      bowl: { far: props(w.far), near: props(w.near) }, lamps: lightRig(!!open, glass), glass: glass ? props(buildGlass()) : null,
      screens: { wall: { far: quads(q.wall.far), near: quads(q.wall.near) }, ribbon: { far: quads(q.ribbon.far), near: quads(q.ribbon.near) }, board: quads(q.board), video: quads(q.video), caption: quads(q.caption) },
    };
  })());
  // The ball keeps its rest position in the colour slot; the shader paints from that.
  const ballSrc = buildBall();
  const ballData = [];
  for (const i of ballSrc.index) {
    const o = i * STRIDE;
    const p = [...ballSrc.data.slice(o, o + 6)];
    ballData.push(...p, p[0], p[1], p[2]);
  }
  const ball = props(new Float32Array(ballData));

  const G = 150;
  const fieldVb = buf(new Float32Array([-G, -G, 0, FIELD.WIDTH + G, -G, 0, FIELD.WIDTH + G, 100 + G, 0, -G, -G, 0, FIELD.WIDTH + G, 100 + G, 0, -G, 100 + G, 0]));
  const fieldVao = vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, fieldVb); attr('aPos', 3, 3, 0); });
  const skyVb = buf(SKY_DOME);
  const skyVao = vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, skyVb); attr('aPos', 3, 3, 0); });

  const fan = fanMesh();
  const fanVb = buf(fan);
  const crowdBuf = { far: { b: gl.createBuffer(), n: 0 }, near: { b: gl.createBuffer(), n: 0 } };
  for (const k of ['far', 'near']) {
    crowdBuf[k].vao = vao(() => {
      gl.bindBuffer(gl.ARRAY_BUFFER, fanVb);
      attr('aPos', 3, 3, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, crowdBuf[k].b);
      attr('aFan', 4, 8, 0, 1);
      attr('aLook', 4, 8, 4, 1);
    });
  }

  const spriteData = new Float32Array(MAX_SPRITES * 12);
  const spriteVb = buf(spriteData, gl.DYNAMIC_DRAW);
  const quadVb = buf(new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]));
  const fallVao = vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, quadVb); attr('aPos', 2, 2, 0); });
  const spriteVao = vao(() => {
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVb);
    attr('aPos', 2, 2, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, spriteVb);
    attr('aAt', 4, 12, 0, 1); attr('aCol', 4, 12, 4, 1); attr('aKind', 4, 12, 8, 1);
  });

  // --- textures ----------------------------------------------------------------------------------
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const image = (src, { repeat = false, mips = true } = {}) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    fillTex(t, src, mips);
    const w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (aniso && mips) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(12, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  };
  function fillTex(t, src, mips = true) {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  }
  const people = gl.createTexture();
  const peopleData = new Float32Array(TEX_W * MAX_PEOPLE * 4);
  gl.bindTexture(gl.TEXTURE_2D, people);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, TEX_W, MAX_PEOPLE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

  const shadowTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, shadowTex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const shadowFb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
  gl.drawBuffers([gl.NONE]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  let paintedBadges = haveBadges();
  const tex = { digits: image(digitAtlas()), marks: image(markAtlas()), paint: null, ribbon: null, wall: null, board: null };
  const board = createBoard();
  tex.board = image(board.canvas);
  const caption = createCaption();
  tex.caption = image(caption.canvas);

  // The big screens' own picture: a second, small view of the game.
  const vid = { w: 720, h: 306, on: false };
  vid.tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, vid.tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, vid.w, vid.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.generateMipmap(gl.TEXTURE_2D);
  const vidZ = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, vidZ);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, vid.w, vid.h);
  vid.fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, vid.fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, vid.tex, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, vidZ);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const tracks = createTracks(gl);
  let openEnd = true;
  let plan = true;
  let land = [0.15, 0.75, 0.5, 0];
  const IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  let venue = '';
  let signs = null;
  let signKey = '';
  let level = quality;

  // How long the GPU spends on a picture, sampled now and then.
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  let query = null;
  let asked = false;
  let tick = 0;
  const timed = (v) => {
    if (query && asked && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
      const ms = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
      if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) { R.gpuMs = R.gpuSamples ? R.gpuMs * 0.9 + ms * 0.1 : ms; R.gpuSamples++; }
      asked = false;
    }
    if (!timer || asked || ++tick % 8) { frame(v); return; }
    query ||= gl.createQuery();
    gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    frame(v);
    gl.endQuery(timer.TIME_ELAPSED_EXT);
    asked = true;
  };

  const R = {
    canvas, gl, board, people: 0, lost: false, gpuMs: 0, gpuSamples: 0,

    /** 'high' | 'low'. Low drops the shadow map, the upper deck's crowd density and the far detail. */
    setQuality(q) { if (q !== level) { level = q; venue = ''; } },
    get quality() { return level; },

    resize(w, h) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } },

    /** Dress the building for a game. Cheap to call every frame; it only works when something changed. */
    /** `roof` is false, true, or 'glass'. */
    setVenue(home, away, roofed = false) {
      const key = `${home}|${away}|${level}|${roofed}`;
      const refresh = paintedBadges !== haveBadges();
      if (key === venue && !refresh) return;
      if (refresh) {
        fillTex(tex.marks, markAtlas());
        paintedBadges = haveBadges();
      }
      const newHome = refresh || venue.split('|')[0] !== String(home);
      venue = key;
      openEnd = roofed !== true;
      plan = roofed === 'glass' ? 'glass' : openEnd;
      land = landOf(home);
      if (newHome) {
        for (const [k, src, repeat] of [['paint', fieldPaint(home), false], ['ribbon', ribbon(home), true], ['wall', wallPaint(home), true]]) {
          if (tex[k]) gl.deleteTexture(tex[k]);
          tex[k] = image(src, { repeat });
        }
      }
      const c = buildCrowd(home, away, level === 'high' ? 1 : 0.55, openEnd);
      for (const k of ['far', 'near']) {
        gl.bindBuffer(gl.ARRAY_BUFFER, crowdBuf[k].b);
        gl.bufferData(gl.ARRAY_BUFFER, c[k], gl.STATIC_DRAW);
        crowdBuf[k].n = c[k].length / 8;
      }
    },

    /** Hand out the crowd's signs. `texts` is what is written on them; a new list means new signs. */
    setSigns(home, away, texts) {
      const key = `${home}|${openEnd}|${texts.join()}`;
      if (key === signKey) return;
      signKey = key;
      const n = Math.min(texts.length, SIGN_GRID.cols * SIGN_GRID.rows);
      if (signs) { gl.deleteTexture(signs.tex); for (const k of ['far', 'near']) { gl.deleteVertexArray(signs[k].vao); gl.deleteBuffer(signs[k].vb); } }
      const s = buildSigns(home, n, openEnd);
      signs = { tex: image(signAtlas(texts.slice(0, n), SIGN_GRID.cols, SIGN_GRID.rows, [home, away])), far: quads(s.far), near: quads(s.near) };
      R.signSpots = s.spots;
    },
    signSpots: [],
    tracks,

    updateBoard(...a) { if (board.paint(...a)) fillTex(tex.board, board.canvas); },

    /** Shoot a view onto the stadium's video boards instead of the canvas. */
    frameVideo(v) {
      frame(v, vid);
      gl.bindTexture(gl.TEXTURE_2D, vid.tex);
      gl.generateMipmap(gl.TEXTURE_2D);
      vid.on = true;
    },
    videoTex: vid.tex,
    updateCaption(...a) { if (caption.paint(...a)) fillTex(tex.caption, caption.canvas); },

    /** Extra meshes and textures for other scenes (the halftime desk). */
    props, quads, image, fillTex,

    frame: timed,
  };

  /**
   * @param {object} v { cam, mood, people, ball, sprites, spriteCount, lines, time, crowd, venue, posts, extra }
   */
  function frame(v, target = null) {
    const W = target ? target.w : canvas.width;
    const H = target ? target.h : canvas.height;
    if (gl.isContextLost()) { R.lost = true; return; }
    const W0 = v.venue ? v.weather : null;
    let M = moodOf(v.mood, W0);
    if (v.dim) {
      // House lights down, for a scene with its own lamps in it.
      const k = (c, f) => c.map((q) => q * f);
      M = { ...M, sunCol: k(M.sunCol, v.dim), fillCol: k(M.fillCol, v.dim), sky: k(M.sky, v.dim), crowd: k(M.crowd, v.dim * 0.9), sun: v.sun || M.sun, fill: v.fill || M.fill };
    }
    // `Air` is the weather that is out there and `Sky` the light of it. Under glass the room is neither.
    const Air = W0?.out || W0;
    if (Air) {
      if (M.through) M = { ...lightning(M, (Air.flash || 0) * 0.4), through: gusting(lightning(M.through, Air.flash), Air, v.mood) };
      else M = gusting(lightning(M, Air.flash), Air, v.mood);
    }
    const Sky = M.through || M;
    const outside = !!W0 && W0.kind !== 'dome';
    const tv = v.cam.type === 'tv';
    let VP;
    let eye;
    let right;
    let up;
    if (tv) {
      const view = lookAt(v.cam.eye, v.cam.at);
      VP = mul(perspective(v.cam.fov, W / H, 0.4, 460), view);
      eye = v.cam.eye;
      right = [view[0], view[4], view[8]];
      up = [view[1], view[5], view[9]];
    } else {
      VP = gameMatrix(v.cam);
      eye = [v.cam.x, v.cam.y - CAM.BACK, CAM.HEIGHT];
      right = [1, 0, 0];
      up = [0, 0, 1];
    }

    // --- the people texture -----------------------------------------------------------------------
    const lists = { player: {}, civ: {} };
    const ppl = v.people;
    const count = Math.min(ppl.length, MAX_PEOPLE);
    for (let i = 0; i < count; i++) {
      const q = ppl[i];
      peopleData.set(q.bones, i * TEX_W * 4);
      peopleData.set(q.look, (i * TEX_W + BONE_TEXELS) * 4);
      const l = lists[q.mesh];
      for (const part of q.parts) (l[part] ||= []).push(i);
    }
    R.people = count;
    if (count) {
      gl.bindTexture(gl.TEXTURE_2D, people);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TEX_W, count, gl.RGBA, gl.FLOAT, peopleData, 0);
    }
    const runs = [];
    const all = [];
    for (const m of ['player', 'civ']) {
      for (const part in lists[m]) {
        const r = meshes[m].ranges[part];
        if (!r) continue;
        runs.push({ m, part, r, off: all.length, n: lists[m][part].length });
        all.push(...lists[m][part]);
      }
    }
    if (all.length) {
      gl.bindBuffer(gl.ARRAY_BUFFER, slots);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(all), gl.DYNAMIC_DRAW);
    }
    const drawPeople = (ink = false) => {
      for (const d of runs) {
        if (ink && (d.m !== 'player' || (d.part !== 'body' && d.part !== 'shell'))) continue;
        gl.bindVertexArray(meshes[d.m].vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, slots);
        gl.vertexAttribPointer(ATTR.aSlot, 1, gl.FLOAT, false, 4, d.off * 4);
        gl.drawElementsInstanced(gl.TRIANGLES, d.r.count, gl.UNSIGNED_SHORT, d.r.start * 2, d.n);
      }
    };
    const drawProps = (p) => { gl.bindVertexArray(p.vao); gl.drawArrays(gl.TRIANGLES, 0, p.n); };
    const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);

    const sun = norm(M.sun);
    const falling = (w, { at, box, big, k }) => {
      const snow = w.kind === 'snow';
      gl.depthMask(false);
      gl.useProgram(P.fall.p);
      set(P.fall, {
        uVP: VP, uEye: eye, uRight: right, uUp: up, uTime: v.time % 1000, uSnowy: snow ? 1 : 0, uFell: w.fell ?? v.time % 1000, uFlake: w.flake ?? 0.5, uWhite: w.white || 0, uBox: box, uAt: at, uBig: big,
        uBlow: (w.blow ?? w.wind ?? 1) * (snow ? 1.6 : 2.6), uDrift: (w.drift || 0) * (snow ? 1.6 : 2.6),
        uTint: snow ? (big > 1 ? [0.94, 0.96, 1].map((q) => q * (1 - 0.35 * nightness(v.mood))) : [0.94, 0.96, 1]) : nightness(v.mood) > 0.5 ? [0.72, 0.8, 0.95] : [0.8, 0.85, 0.92],
      });
      gl.bindVertexArray(fallVao);
      const most = quality === 'low' ? 1500 : snow ? 5200 : 6400;
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, Math.round(most * (0.12 + 0.88 * w.amount) * (0.8 + 0.4 * (w.gust || 0)) * k * (snow ? (1.7 - 0.95 * (w.flake ?? 0.5)) * (1 + 0.9 * (w.white || 0)) : 1)));
    };
    const ballM = v.ball ? ballMatrix(v.ball) : null;

    // --- shadows ----------------------------------------------------------------------------------
    const shadows = level === 'high';
    let SM = IDENT;
    if (shadows) {
      const f = v.focus || [FIELD.WIDTH / 2, tv ? v.cam.at[1] : v.cam.y + 9, 0];
      const span = v.shadowSpan || 27;
      const c = [f[0], f[1], 0];
      SM = mul(ortho(-span, span, -span, span, 5, 130), lookAt([c[0] + sun[0] * 70, c[1] + sun[1] * 70, sun[2] * 70], c));
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
      gl.viewport(0, 0, SHADOW, SHADOW);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 3);
      if (count) {
        gl.useProgram(P.personZ.p);
        bind(0, people);
        set(P.personZ, { uVP: SM, uPeople: 0 });
        drawPeople();
      }
      gl.useProgram(P.propZ.p);
      set(P.propZ, { uVP: SM, uModel: IDENT });
      if (v.posts) for (const y of [FIELD.Y_MIN, FIELD.Y_MAX]) { set(P.propZ, { uModel: postMatrix(y) }); drawProps(post); }
      if (v.extra) { set(P.propZ, { uModel: IDENT }); for (const x of v.extra) if (x.kind === 'prop') drawProps(x.mesh); }
      if (ballM) { set(P.propZ, { uModel: ballM }); drawProps(ball); }
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }

    // --- the picture ------------------------------------------------------------------------------
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    bind(0, people);
    bind(1, shadowTex);
    bind(2, tex.digits);
    bind(3, tex.marks);
    bind(5, tracks.tex);
    gl.activeTexture(gl.TEXTURE0);
    const light = {
      uVP: VP, uEye: eye, uSun: sun, uSunCol: M.sunCol, uSky: M.sky, uGround: M.ground, uFill: norm(M.fill), uFillCol: M.fillCol,
      uFog: M.fog, uRim: [v.venue ? M.rim || 0 : 0, RIM.z, openEnd ? OPEN_END.z : 0, OPEN_END.y], uRimBox: [RIM.x0, RIM.x1, RIM.y0, RIM.y1], uShadowM: SM, uShadow: 1, uShadowOn: shadows ? 1 : 0, uTime: v.time, uPeople: 0, uDigits: 2, uMarks: 3, uAlpha: 1, uGloss: 0, uModel: IDENT, uWx: [W0?.wet || 0, W0?.mud || 0, W0?.kind === 'snow' ? 0.35 + 0.65 * W0.amount : 0],
    };
    const use = (p, extra) => { gl.useProgram(p.p); set(p, light); if (extra) set(p, extra); };

    if (count) {
      if (level === 'high') { use(P.ink); drawPeople(true); }
      use(P.person);
      drawPeople();
    }
    if (ballM) { use(P.ball, { uModel: ballM, uAlpha: v.ball.alpha ?? 1 }); drawProps(ball); }

    const { bowl, screens, lamps, glass } = v.venue ? building(plan) : {};
    if (v.venue) {
      const near = tv;
      use(P.prop);
      drawProps(bowl.far);
      if (near) drawProps(bowl.near);
      use(P.screen, { uTex: 4, uScroll: [0, 0], uGlow: 0, uDots: 0 });
      bind(4, tex.wall);
      drawProps(screens.wall.far);
      if (near) drawProps(screens.wall.near);
      set(P.screen, { uGlow: 1.5, uDots: 0.5, uScroll: [v.time * 0.006, 0] });
      bind(4, tex.ribbon);
      drawProps(screens.ribbon.far);
      if (near) drawProps(screens.ribbon.near);
      set(P.screen, { uGlow: 1.35, uDots: 0.35, uScroll: [0, 0] });
      bind(4, tex.board);
      drawProps(screens.board);
      if (!target) {
        // A screen cannot be in the picture it is showing.
        set(P.screen, { uGlow: 1.25, uDots: 0.2 });
        bind(4, vid.on && v.video !== false ? vid.tex : tex.board);
        set(P.screen, { uScroll: [0, 0], uFlip: vid.on && v.video !== false ? 0 : 1 });
        drawProps(screens.video);
        set(P.screen, { uFlip: 0, uGlow: 1.5 });
        bind(4, tex.caption);
        drawProps(screens.caption);
      }

      if (signs) {
        set(P.screen, { uGlow: 0, uDots: 0, uFlip: 0, uScroll: [0, 0], uBob: 0.09 + (v.crowd || 0) * 0.22 });
        bind(4, signs.tex);
        drawProps(signs.far);
        if (near) drawProps(signs.near);
        set(P.screen, { uBob: 0 });
      }

      gl.useProgram(P.crowd.p);
      set(P.crowd, { uVP: VP, uEye: eye, uTime: v.time, uMood: v.crowd || 0, uAwayMood: v.awayCrowd ?? v.crowd ?? 0, uWx: [W0?.kind === 'rain' ? 0.12 + 0.36 * W0.wet : 0, W0?.kind === 'snow' ? Math.min(1, 0.15 + W0.lying) : 0, 0], uKey: M.crowd, uKeySun: M.crowdSun || [0, 0, 0], uSun: sun, uRim: [M.rim || 0, RIM.z, openEnd ? OPEN_END.z : 0, OPEN_END.y], uRimBox: [RIM.x0, RIM.x1, RIM.y0, RIM.y1], uFog: M.fog });
      for (const k of near ? ['far', 'near'] : ['far']) {
        gl.bindVertexArray(crowdBuf[k].vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, fan.length / 3, crowdBuf[k].n);
      }
      use(P.field, { uPaint: 4, uTrack: 5, uTrackAt: [TRACK.x0, TRACK.y0, TRACK.w, tracks.flip ? -TRACK.h : TRACK.h], uMud: W0?.mud ?? 0, uWhite: W0?.white || 0, uDrift: W0?.drift || 0, uLines: v.lines || [-99, -99, 0, 0], uSurround: [0.1, 0.2, 0.1], uIce: v.ice ? 1 : 0, uWet: W0?.wet ?? 0, uSnow: W0?.lying ?? 0, uShade: outside && nightness(v.mood) < 0.3 ? shadeOf(W0) : 0, uRain: W0?.kind === 'rain' ? W0.amount : 0,
        uOutAir: W0?.out ? Sky.fog : [0, 0, 0, 0], uOutSnow: Air?.kind === 'snow' && W0.out ? [...[0.42, 0.45, 0.5].map((q) => q * (1 - 0.72 * nightness(v.mood))), GLASS_Y] : [0, 0, 0, GLASS_Y] });
      bind(4, tex.paint);
      gl.bindVertexArray(fieldVao);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    if (v.extra) {
      for (const x of v.extra) {
        if (x.kind === 'prop') { use(P.prop, { uGloss: x.gloss ?? 0.5 }); drawProps(x.mesh); }
        else { use(P.screen, { uTex: 4, uScroll: x.scroll || [0, 0], uGlow: x.glow ?? 1, uDots: 0 }); bind(4, x.tex); drawProps(x.mesh); }
      }
    }
    if (v.venue) {
      gl.depthFunc(gl.LEQUAL);
      gl.useProgram(P.sky.p);
      set(P.sky, { uVP: VP, uEye: eye, uTop: Sky.top, uMid: Sky.mid, uLow: Sky.low, uStars: Sky.stars, uCloud: Sky.cloud, uCover: Sky.cover || 0, uDisc: Sky.disc || [0, 0, -1], uHalo: [...(Sky.glow || [0, 0, 0]), Sky.glowK || 0], uDusk: Sky.dusk || 0, uFogC: [Sky.fog[0], Sky.fog[1], Sky.fog[2]], uFall: Air?.kind === 'rain' ? W0.amount : 0, uGust: Air?.drift || 0, uLand: land, uLit: nightness(v.mood), uHaze: 1 - Math.exp(-Sky.fog[3] * 150), uFlash: Air?.flash || 0, uBolt: Air?.where || 0, uRoof: M.roof || 0, uTime: v.time });
      gl.bindVertexArray(skyVao);
      gl.drawArrays(gl.TRIANGLES, 0, SKY_DOME.length / 3);
    }

    // --- see-through things, last -----------------------------------------------------------------
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (glass && W0?.out) {
      // What is falling out there, and then the glass in front of it.
      gl.depthMask(false);
      if (Air.kind === 'rain' || Air.kind === 'snow') falling(Air, { at: [FIELD.WIDTH / 2, GLASS_Y + 25, 0], box: [170, 46, 42], big: 6, k: target ? 0.25 : 0.75 });
      use(P.glass, { uOn: [Air.kind === 'rain' ? Air.amount : 0, Air.lying || 0, nightness(v.mood), 0.8 - 0.55 * nightness(v.mood)] });
      drawProps(glass);
      gl.depthMask(true);
    }
    if (v.posts) {
      for (const [i, y] of [FIELD.Y_MAX, FIELD.Y_MIN].entries()) {
        const a = v.posts[i];
        if (a <= 0.01) continue;
        gl.depthMask(a > 0.98);
        use(P.prop, { uModel: postMatrix(y), uAlpha: a, uGloss: 0.7 });
        drawProps(post);
      }
    }
    let n = v.spriteCount || 0;
    const wetAir = Math.min(1, (W0?.amount || 0) * 4);
    if (n || v.venue) {
      spriteData.set(v.sprites.subarray(0, Math.min(n, MAX_SPRITES - 200) * 12));
      n = Math.min(n, MAX_SPRITES - 200);
      if (v.venue) {
        for (const l of lamps) {
          if (l.near && !tv) continue;
          const on = lampAt(M, l.bank);
          const o = n * 12;
          spriteData.set([l.x, l.y, l.z, (l.mast ? 0.75 : 0.95) + (l.mast ? 1 : 1.6) * on, 1.6, 1.62, 1.75, 0.25 + 0.75 * on, 4, 1, 1, 0], o);
          n++;
          if (outside && ['rain', 'snow', 'fog'].includes(W0.kind)) {
            // Light standing in the wet air round each bank. One to a mast: its eight lamps share it.
            if (l.mast && !l.halo) continue;
            spriteData.set([l.x, l.y, l.z, l.mast ? 5 + 4 * W0.amount : 9 + 7 * W0.amount, M.fog[0] + 0.5, M.fog[1] + 0.52, M.fog[2] + 0.58, (0.1 + 0.12 * W0.amount) * wetAir * (l.mast ? 2.2 : 1) * on, 0, 1, 1, 0], n * 12);
            n++;
          }
        }
      }
      if (v.venue && outside && nightness(v.mood) > 0.35 && ['rain', 'snow', 'fog'].includes(W0.kind)) {
        // The beams themselves, where there is something in the air for them to catch on.
        for (const l of lamps) {
          if (!l.halo) continue;
          for (const q of [-1, 1]) {
            const x = l.x + (FIELD.WIDTH / 2 - l.x) * 0.34 + q * 7;
            const c = [x, l.y - 14, l.z - 9];
            const d = [c[0] - l.x, c[1] - l.y, c[2] - l.z];
            const [ax, ay] = [d[0] * right[0] + d[1] * right[1] + d[2] * right[2], d[0] * up[0] + d[1] * up[1] + d[2] * up[2]];
            const len = Math.hypot(ax, ay);
            if (len < 3 || n >= MAX_SPRITES - 1) continue;
            spriteData.set([...c, 5.2, 0.8, 0.86, 1, (0.035 + 0.05 * W0.amount) * wetAir * nightness(v.mood), 5, 1, len / 5.2, Math.atan2(ax, -ay)], n * 12);
            n++;
          }
        }
      }
      gl.depthMask(false);
      gl.useProgram(P.sprite.p);
      set(P.sprite, { uVP: VP, uRight: right, uUp: up, uTime: v.time });
      gl.bindVertexArray(spriteVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, spriteVb);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, spriteData, 0, n * 12);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-2, -4);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    if (W0 && (W0.kind === 'rain' || W0.kind === 'snow')) {
      // Hung in a box that travels with the camera and stands still in the world.
      const f = tv ? norm([v.cam.at[0] - eye[0], v.cam.at[1] - eye[1], 0]) : [0, 1, 0];
      const reach = tv ? 13 : 24;
      falling(W0, { at: [eye[0] + f[0] * reach, eye[1] + f[1] * reach, 0], box: [46, 40, 22], big: 1, k: target ? 0.4 : 1 });
    }
    gl.depthMask(true);
    gl.bindVertexArray(null);
  }

  const postMatrix = (y) => {
    // The near one is turned round, so both goosenecks stand behind their own end line.
    const s = y > 0 ? 1 : -1;
    return new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1, 0, s > 0 ? 0 : FIELD.WIDTH, y, 0, 1]);
  };

  /** Point the ball's long axis along `a`, roll it by `roll`, and put it at `p`. */
  function ballMatrix(b) {
    const y = norm(b.a);
    const ref = Math.abs(y[2]) > 0.95 ? [1, 0, 0] : [0, 0, 1];
    const x0 = norm(cross(y, ref));
    const z0 = cross(x0, y);
    const c = Math.cos(b.roll || 0);
    const s = Math.sin(b.roll || 0);
    const x = [0, 1, 2].map((i) => x0[i] * c + z0[i] * s);
    const z = [0, 1, 2].map((i) => z0[i] * c - x0[i] * s);
    const k = b.size;
    return new Float32Array([x[0] * k, x[1] * k, x[2] * k, 0, y[0] * k, y[1] * k, y[2] * k, 0, z[0] * k, z[1] * k, z[2] * k, 0, b.p[0], b.p[1], b.p[2], 1]);
  }

  return R;
}

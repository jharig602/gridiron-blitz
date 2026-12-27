/** Every GLSL program the renderer uses. WebGL2, no extensions required. */
import { MARK_ROWS } from './paint.js';

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DShadow;
`;

/** Lighting shared by everything that is lit. Colours arrive in sRGB and are lit in linear. */
const LIGHT = `
uniform vec3 uEye;
uniform vec3 uSun;        // toward the key light
uniform vec3 uSunCol;
uniform vec3 uSky;
uniform vec3 uGround;
uniform vec3 uFill;       // a second, unshadowed light from across the bowl
uniform vec3 uFillCol;
uniform vec4 uFog;        // rgb, density
uniform mat4 uShadowM;
uniform sampler2DShadow uShadow;
uniform float uShadowOn;
uniform vec3 uWx;         // on the people: wet, mud, snow
vec3 lin(vec3 c) { return c * c * (c * 0.305306011 + 0.682171111) + c * 0.012522878; }
uniform vec4 uRim;        // the roof the sun goes down behind: how much of it there is, its height
uniform vec4 uRimBox;     // and where it stands: x0, x1, y0, y1
// Is the sun over the edge of the stadium, seen from here? This is the shadow that crosses the field.
float rim(vec3 p) {
  if (uRim.x <= 0.0) return 1.0;
  vec2 d = uSun.xy;
  vec2 e = vec2(d.x > 0.0 ? uRimBox.y : uRimBox.x, d.y > 0.0 ? uRimBox.w : uRimBox.z) - p.xy;
  vec2 t = e / (abs(d.x) + abs(d.y) < 1e-4 ? vec2(1e-4) : vec2(abs(d.x) < 1e-4 ? 1e-4 : d.x, abs(d.y) < 1e-4 ? 1e-4 : d.y));
  float s = min(t.x, t.y), top = uRim.y;
  // Out through the open end there is only the low stand in the way.
  if (uRim.z > 0.0 && d.y > 0.0 && t.y < t.x) { s = (uRim.w - p.y) / d.y; top = uRim.z; if (s < 0.0) return 1.0; }
  float z = p.z + s * uSun.z - top;
  return 1.0 - uRim.x * (1.0 - (s < 0.0 ? 0.0 : smoothstep(-0.55, 0.55, z)));
}
float shade(vec3 p, vec3 n) {
  float r = rim(p);
  if (uShadowOn < 0.5 || r < 0.01) return r;
  vec4 s = uShadowM * vec4(p + n * 0.05, 1.0);
  vec3 q = s.xyz * 0.5 + 0.5;
  if (q.x < 0.002 || q.x > 0.998 || q.y < 0.002 || q.y > 0.998 || q.z > 1.0) return r;
  float a = 0.0; const float T = 1.0 / 2048.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++)
    a += texture(uShadow, vec3(q.xy + vec2(float(i), float(j)) * T * 1.1, q.z - 0.0012));
  return r * a / 9.0;
}
vec3 tone(vec3 c) {
  c *= 0.8;
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}
vec3 fogged(vec3 c, vec3 p) {
  float d = length(p - uEye);
  return mix(c, uFog.rgb, 1.0 - exp(-d * uFog.a));
}
`;

const BONES = `
in vec3 aPos; in vec3 aNrm; in float aMat; in vec2 aBone; in float aW; in float aSlot;
uniform sampler2D uPeople;
void skin(int slot, out vec3 P, out vec3 Nn) {
  ivec2 b = ivec2(aBone + 0.5) * 3;
  vec4 r0 = mix(texelFetch(uPeople, ivec2(b.x, slot), 0), texelFetch(uPeople, ivec2(b.y, slot), 0), aW);
  vec4 r1 = mix(texelFetch(uPeople, ivec2(b.x + 1, slot), 0), texelFetch(uPeople, ivec2(b.y + 1, slot), 0), aW);
  vec4 r2 = mix(texelFetch(uPeople, ivec2(b.x + 2, slot), 0), texelFetch(uPeople, ivec2(b.y + 2, slot), 0), aW);
  vec4 q = vec4(aPos, 1.0);
  P = vec3(dot(r0, q), dot(r1, q), dot(r2, q));
  Nn = normalize(vec3(dot(r0.xyz, aNrm), dot(r1.xyz, aNrm), dot(r2.xyz, aNrm)));
}
`;

export const PERSON_VS = `${HEAD}${BONES}
uniform mat4 uVP;
out vec3 vPos; out vec3 vNrm; out vec3 vRest; out float vMat; flat out int vSlot;
void main() {
  int slot = int(aSlot + 0.5);
  vec3 P, n;
  skin(slot, P, n);
  vPos = P; vNrm = n; vRest = aPos; vMat = aMat; vSlot = slot;
  gl_Position = uVP * vec4(P, 1.0);
}`;

// Ink silhouette follows the same bone blend. Push the expanded shell behind the surface.
export const INK_VS = `${HEAD}${BONES}
uniform mat4 uVP;
out vec4 rest;
void main() {
  rest = vec4(aPos, aMat);
  vec3 P, n;
  skin(int(aSlot + 0.5), P, n);
  vec4 p = uVP * vec4(P, 1.0);
  vec2 dn = (uVP * vec4(n, 0.0)).xy;
  dn.x *= 1.77778;
  p.xy += dn / max(0.48, length(dn)) * vec2(0.0023,0.0041) * min(21.0,p.w);
  p.z += 0.0012 * p.w;
  gl_Position = p;
}`;
export const INK_FS = `${HEAD}
in vec4 rest;
out vec4 o;
void main() {
  if (abs(rest.w - 2.0) < 0.5 && (rest.z < 1.69 ||
      (rest.y > 0.05 && abs(rest.x) < 0.132 && rest.z < 1.92))) discard;
  o = vec4(0.018, 0.027, 0.061, 1.0);
}`;

export const PERSON_SHADOW_VS = `${HEAD}${BONES}
uniform mat4 uVP;
void main() { vec3 P, n; skin(int(aSlot + 0.5), P, n); gl_Position = uVP * vec4(P, 1.0); }`;

export const DEPTH_FS = `${HEAD} void main() {}`;

/**
 * The man. Colour comes from the palette row by material; everything finer — numbers, stripes,
 * the helmet's mark, the face — is painted from the rest-pose position, so it is sharp at any size.
 */
export const PERSON_FS = `${HEAD}${LIGHT}
in vec3 vPos; in vec3 vNrm; in vec3 vRest; in float vMat; flat in int vSlot;
uniform sampler2D uPeople; uniform sampler2D uDigits; uniform sampler2D uMarks;
uniform float uTime;
out vec4 o;
vec4 pal(int i) { return texelFetch(uPeople, ivec2(45 + i, vSlot), 0); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float aa(float d) { float w = fwidth(d) * 0.75 + 1e-5; return smoothstep(-w, w, d); }
vec2 digits(vec2 uv, float num, vec2 gx, vec2 gy) {
  // uv runs 0..1 across the whole number and 0..1 up it.
  float two = step(9.5, num);
  float x = uv.x * (1.0 + two);
  float d = two > 0.5 ? (x < 1.0 ? floor(num / 10.0) : mod(num, 10.0)) : num;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec2(0.0);
  float k = 1.0 + two;
  vec2 t = vec2((d + 0.09 + fract(x) * 0.82) / 10.0, 1.0 - uv.y);
  vec2 sc = vec2(0.082 * k, -1.0);
  return textureGrad(uDigits, t, gx * sc, gy * sc).rg;
}
void main() {
  int m = int(vMat + 0.5);
  vec3 R = vRest;
  vec3 N = normalize(vNrm);
  vec3 V = normalize(uEye - vPos);
  bool inside = !gl_FrontFacing;
  vec4 info = pal(22);              // number, mark, hit flash, fire
  vec4 more = pal(23);              // talk, outfit, blink, dirt
  vec3 col = pal(m).rgb;
  float gloss = 0.0, spec = 0.04, rough = 24.0, wrap = 0.15;
  vec3 emit = vec3(0.0);
  float num = info.x;
  // Gradients for anything textured, taken before any branch.
  vec2 rx = dFdx(R.xz), ry = dFdy(R.xz);
  vec2 hx = dFdx(R.yz), hy = dFdy(R.yz);
  float outfit = more.y;

  if (m == 0) {
    float ax = abs(R.x);
    // Cloth: soft folds, stronger at the waist where it is tucked.
    float f = noise(vec2(R.x * 9.0 + float(vSlot) * 3.1, R.z * 16.0)) - 0.5;
    N = normalize(N + vec3(f * 0.5, 0.0, f * 0.35) * (R.z < 1.34 ? 0.75 : 0.25));
    if (outfit < 0.5) {
      // Fade the mesh weave before the holes project to less than a pixel.
      float weave = 1.0 - smoothstep(0.002, 0.009, length(rx) + length(ry));
      vec2 knit = R.xz * vec2(87.0, 112.0);
      knit.x += 0.5 * mod(floor(knit.y), 2.0);
      col *= 1.0 - 0.21 * weave * (1.0 - smoothstep(0.12, 0.3, length(fract(knit) - 0.5)));
      // Contrast yoke, woven piping and inset panels wrap with the pads.
      float seam = ax - 0.188 - 0.17 * (R.z - 1.24);
      float sidePanel = aa(seam) * (1.0 - aa(R.z - 1.425));
      col *= 1.0 - 0.27 * sidePanel;
      col = mix(col, pal(19).rgb, aa(0.007 - abs(seam)) * (1.0 - aa(R.z - 1.43)));
      float piping = R.z - 1.485 - (ax - 0.2) * 0.32;
      col = mix(col, pal(19).rgb, aa(0.011 - abs(piping)) * aa(ax - 0.17));
      float collar = R.z - 1.541 - ax * 0.55;
      col = mix(col, pal(21).rgb, aa(collar) * (1.0 - aa(ax - 0.17)));
      col = mix(col, pal(19).rgb, aa(0.008 - abs(collar)) * (1.0 - aa(ax - 0.17)));
      if (ax > 0.24 && R.z < 1.42) {
        vec3 band = pal(19).rgb;
        col = mix(col, band, aa(0.017 - abs(R.z - 1.366)));
        col = mix(col, band, aa(0.006 - abs(R.z - 1.398)));
      }
      if (num >= 0.0) {
        float s = R.y > 0.0 ? 1.0 : -1.0;
        float two = step(9.5, num);
        float h = R.y > 0.0 ? 0.254 : 0.315;
        float w = (two > 0.5 ? 0.335 : 0.185) * (R.y > 0.0 ? 0.82 : 1.0);
        float z0 = R.y > 0.0 ? 1.207 : 1.163;
        vec2 uv = vec2(s < 0.0 ? R.x / w + 0.5 : -R.x / w + 0.5, (R.z - z0) / h);
        vec2 sc = vec2((s < 0.0 ? 1.0 : -1.0) / w, 1.0 / h);
        vec2 d = digits(uv, num, rx * sc, ry * sc);
        if (ax < 0.2 && R.z < 1.47) { col = mix(col, pal(21).rgb, d.g); col = mix(col, pal(20).rgb, d.r); }
        // The small number on the point of each shoulder.
        float sx = R.x > 0.0 ? 1.0 : -1.0;
        vec2 u2 = vec2((R.y * -sx) / 0.13 + 0.5, (ax - 0.225) / -0.12 + 1.0);
        vec2 g = vec2(1.0 / 0.13, 1.0 / 0.12) * fwidth(R.y);
        vec2 d2 = digits(u2, num, vec2(g.x, 0.0) * 0.7, vec2(0.0, g.y) * 0.7);
        if (R.z > 1.56 && ax > 0.2) col = mix(col, pal(20).rgb, d2.r);
      }
      spec = 0.05; rough = 18.0;
    } else if (outfit < 1.5) {
      // Officials.
      float st = sin(R.x * 62.0);
      col = mix(vec3(0.045), vec3(0.93), smoothstep(-0.25, 0.25, st));
    } else if (outfit < 2.5) {
      // A suit: lapels, shirt, tie.
      float open = 0.012 + max(0.0, R.z - 1.2) * 0.2;
      if (R.y > 0.02 && R.z > 1.2) {
        float v = ax - open;
        col = mix(pal(24).rgb, col, aa(v));
        float tie = ax - (0.014 + (1.6 - R.z) * 0.035);
        if (v < 0.0) { float w = sin((R.z + R.x * 0.7) * 95.0); col = mix(pal(25).rgb * (0.86 + 0.14 * step(0.0, w)), col, aa(tie)); }
        float lapel = ax - open - 0.05 - 0.02 * step(1.4, R.z);
        if (v > 0.0) col *= mix(1.32, 1.0, aa(lapel));
        col *= mix(0.5, 1.0, aa(abs(lapel) - 0.0025));
      }
      col = mix(col, pal(24).rgb, step(0.24, ax) * step(R.z, 0.955));
      spec = 0.03;
    } else {
      // A coach's quarter-zip.
      if (R.y > 0.0) col = mix(pal(24).rgb, col, aa(ax - 0.007 - step(R.z, 1.36) * 1.0));
      col = mix(col, pal(24).rgb, step(0.26, ax) * aa(0.02 - abs(R.z - 1.3)));
    }
  } else if (m == 1) {
    float f = noise(vec2(R.x * 12.0, R.z * 20.0)) - 0.5;
    N = normalize(N + vec3(f, f * 0.4, 0.0) * 0.25);
    if (outfit < 0.5) {
      float off = abs(R.x) > 0.125 || R.z > 0.96 ? 1.0 : 0.0;
      float st = aa(0.024 - abs(R.y - 0.004)) * off * aa(R.z - 0.52);
      col = mix(col, pal(17).rgb, st);
      col = mix(col, pal(20).rgb, off * aa(R.z - 0.54) * aa(0.005 - abs(abs(R.y - 0.004) - 0.035)));
      // Knee and thigh pads under the cloth.
      N = normalize(N + vec3(0.0, 0.0, 0.35) * smoothstep(0.03, 0.0, abs(length(vec2((abs(R.x) - 0.125) * 1.4, R.z - 0.8)) - 0.085)) * step(0.0, R.y));
      spec = 0.09; rough = 22.0;
      col *= mix(1.0, 0.72, more.w * smoothstep(0.45, 0.8, noise(R.xz * 9.0 + float(vSlot))) * smoothstep(1.0, 0.5, R.z));
    }
  } else if (m == 2) {
    // The shell. Cut the face out of it.
    float open = max(abs(R.x) - 0.128 + max(0.0, 1.76 - R.z) * 0.3, max(R.z - 1.915, 1.7 - R.z));
    if (R.y > 0.06 && open < 0.0) discard;
    if (R.z < 1.69) discard;
    if (inside) { col = vec3(0.05); N = -N; }
    else {
      col = mix(col, vec3(0.02), R.y > 0.05 ? aa(0.008 - open) : 0.0);
      float z = R.z;
      col = mix(col, pal(16).rgb, aa(0.026 - abs(R.x)) * step(1.8, z));
      col = mix(col, pal(26).rgb, aa(0.004 - abs(abs(R.x) - 0.036)) * step(1.8, z));
      // Rear bumper and recessed crown vents.
      if (R.y < -0.05) {
        float bumper = max(abs(R.x) - 0.092, abs(z - 1.731) - 0.017);
        col = mix(col, pal(26).rgb, aa(-bumper));
        col = mix(col, pal(2).rgb, aa(-bumper - 0.006));
      }
      vec2 vent = vec2(abs(R.x) - 0.067, abs(R.y - 0.017) - 0.059);
      col = mix(col, vec3(0.035), aa(0.009 - length(vent * vec2(1.0, 0.39))) * step(1.955, z));
      float sd = R.x > 0.0 ? 1.0 : -1.0;
      vec2 q = vec2((R.y * sd + 0.012 * sd) / 0.2 + 0.5, (z - 1.868) / 0.2 + 0.5);
      if (abs(R.x) > 0.07 && q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) {
        float id = info.y;
        vec2 cell = vec2(mod(id, 8.0), floor(id / 8.0));
        vec2 t = (cell + vec2(q.x, 1.0 - q.y)) / vec2(8.0, ${MARK_ROWS.toFixed(1)});
        vec4 mk = textureGrad(uMarks, t, hx * vec2(sd, -0.5) / 1.6, hy * vec2(sd, -0.5) / 1.6);
        col = col * (1.0 - mk.a) + mk.rgb;
      }
      // Ear hole.
      col = mix(vec3(0.015), col, abs(R.x) > 0.12 ? aa(length(vec2(R.y + 0.005, z - 1.775)) - 0.017) : 1.0);
      gloss = 1.0; spec = 0.9; rough = 130.0;
    }
  } else if (m == 3 || m == 13) {
    wrap = 0.35; spec = 0.12; rough = 14.0;
    if (m == 13) {
      vec3 skin = col;
      if (outfit < 0.5) {
        // Eyes and eye black, in the shadow of the shell.
        vec2 e = vec2(abs(R.x) - 0.042, R.z - 1.862);
        if (R.y > 0.05) {
          float brow = e.y - e.x * 0.23;
          col = mix(vec3(0.86), col, aa(length(e * vec2(0.57, 1.25)) - 0.0125));
          col = mix(vec3(0.05), col, aa(length(e) - 0.0085));
          col = mix(skin * 0.43, col, aa(0.006 - brow));
          col = mix(vec3(0.045), col, aa(max(abs(e.x) - 0.026, abs(brow - 0.012) - 0.005)));
          col = mix(vec3(0.03), col, aa(max(abs(e.x) - 0.026, abs(e.y + 0.026) - 0.007)));
          col = mix(skin * 0.45, col, aa(max(abs(R.x) - 0.03, abs(R.z - 1.768) - 0.004)));
        }
        col *= 0.8;
      } else {
        float talk = more.x;
        vec2 e = vec2(abs(R.x) - 0.04, R.z - 1.858);
        if (R.y > 0.05) {
          float lid = mix(1.0, 9.0, more.z);
          float eye = length(e * vec2(0.68, 1.35 * lid)) - 0.0135;
          vec3 ec = mix(vec3(0.16, 0.1, 0.06), vec3(0.93), aa(length(e + vec2(R.x > 0.0 ? -0.001 : 0.001, 0.0)) - 0.0078));
          ec = mix(vec3(0.01), ec, aa(length(e) - 0.0038));
          ec = mix(vec3(1.0), ec, aa(length(e - vec2(0.002, 0.003)) - 0.0016));
          col = mix(ec, col, aa(eye));
          col = mix(skin * 0.4, col, min(1.0, aa(abs(eye - 0.0008) - 0.0012) + step(e.y, 0.0)));
          // Brow, cheek, nostril, lips.
          col = mix(pal(11).rgb, col, aa(max(abs(e.x - 0.002) - 0.024, abs(e.y - 0.0255 + abs(e.x) * 0.16 - talk * 0.003) - 0.0045)));
          col = mix(skin * vec3(0.8, 0.62, 0.58), col, 0.82 + 0.18 * smoothstep(0.0, 0.045, length(vec2(abs(R.x) - 0.058, R.z - 1.808))));
          float op = 0.0025 + talk * 0.017;
          // Turned up at the corners: at rest he is a man enjoying himself.
          vec2 q = vec2(R.x, R.z - 1.7655 - R.x * R.x * 5.5);
          float w = 0.033 - talk * 0.004;
          float lips = length(q / vec2(w + 0.006, op + 0.0085)) - 1.0;
          float mouth = length(q / vec2(w, op)) - 1.0;
          col = mix(mix(skin, vec3(0.6, 0.22, 0.2), 0.42), col, aa(lips));
          vec3 mc = mix(vec3(0.9), vec3(0.16, 0.03, 0.03), smoothstep(0.0, 0.004, op * 0.35 - q.y));
          col = mix(talk > 0.12 ? mc : vec3(0.2, 0.06, 0.05), col, aa(mouth));
        }
        // Jaw shadow, and a little age.
        col *= 1.0 - 0.13 * smoothstep(1.79, 1.72, R.z);
      }
    } else if (outfit > 1.5 && outfit < 2.5 && R.z < 1.655) {
      col = pal(24).rgb;           // the shirt collar
    }
  } else if (m == 9) {
    if (outfit < 0.5) {
      col = mix(col, pal(21).rgb, aa(0.037 - abs(R.z - 1.16)));
      col = mix(col, pal(19).rgb, aa(0.009 - abs(R.z - 1.146)));
      col = mix(col, pal(12).rgb, aa(0.026 - abs(R.z - 0.987)));
    }
    wrap = 0.3; spec = 0.1; rough = 14.0;
  } else if (m == 4) {
    col = mix(col, pal(18).rgb, aa(0.018 - abs(R.z - 0.425)) + aa(0.007 - abs(R.z - 0.385)));
  } else if (m == 5) {
    col = mix(col, vec3(0.82), step(R.z, 0.026));
    col = mix(col, pal(16).rgb, aa(0.007 - abs(R.z - 0.055 - (R.y) * 0.18)) * step(0.0, R.y) * step(R.y, 0.12));
    spec = 0.35; rough = 40.0;
  } else if (m == 6) {
    spec = 0.2; rough = 26.0;
    if (outfit < 0.5) {
      col = mix(col, col * 0.55, step(0.0, R.y) * 0.6 * step(R.z, 0.9));
      col = mix(col, pal(19).rgb, aa(0.013 - abs(R.z - 0.908)));
      float slash = abs(R.z - 0.852 - R.y * 0.44);
      col = mix(col, pal(16).rgb, aa(0.008 - slash) * aa(abs(R.x) - 0.326));
    }
  } else if (m == 7) {
    spec = 0.7; rough = 60.0; gloss = 0.3;
  } else if (m == 8) {
    float b = aa(max(abs(R.x) - 0.03, abs(R.z - 1.093) - 0.016)) * 0.0;
    if (R.y > 0.05 && abs(R.x) < 0.028) { col = vec3(0.75); spec = 0.8; gloss = 0.4; }
    col += b;
  } else if (m == 10) {
    float skyLine = smoothstep(-0.15, 0.28, reflect(-V, N).z);
    col = mix(vec3(0.015,0.026,0.067), vec3(0.10,0.53,0.87), skyLine);
    spec = 1.0; rough = 135.0; gloss = 1.85;
  } else if (m == 11) {
    float s = noise(vec2(atan(R.x, R.y) * 26.0, R.z * 9.0));
    col *= 0.7 + 0.6 * s; spec = 0.22; rough = 20.0;
  }

  if (inside && m != 2) N = -N;
  // --- what the day has done to him ------------------------------------------------------------
  if (uWx.x + uWx.y + uWx.z > 0.0 && !inside) {
    bool skinny = m == 3 || m == 13 || m == 9;
    float sd = float(vSlot) * 1.7;
    if (outfit < 0.5 && uWx.y > 0.0) {
      // Mud, from the ground up, and wherever he landed.
      float low = smoothstep(1.25, 0.1, R.z);
      float nz = noise(R.xz * 6.0 + sd) * 0.55 + noise(R.xz * 19.0 + R.y * 9.0 + sd) * 0.45;
      float had = uWx.y * (0.45 + 0.75 * fract(sd * 0.37));
      float md = smoothstep(0.86 - had * (0.3 + 0.5 * low), 0.98 - had * (0.3 + 0.42 * low), nz) * (skinny ? 0.35 : m == 2 ? 0.4 : 0.85);
      col = mix(col, uWx.z > 0.0 ? vec3(0.34, 0.31, 0.27) : vec3(0.23, 0.165, 0.095) * (0.8 + 0.4 * nz), md);
    }
    if (uWx.x > 0.0) {
      // Soaked cloth goes dark and shines; skin just shines.
      if (!skinny && m != 2 && m != 7) col *= 1.0 - 0.26 * uWx.x;
      spec = max(spec, (skinny ? 0.5 : 0.34) * uWx.x); rough = mix(rough, 70.0, 0.55 * uWx.x);
      gloss = max(gloss, 0.16 * uWx.x);
    }
    if (uWx.z > 0.0 && m != 13) {
      float up = smoothstep(0.3, 0.8, N.z) * smoothstep(0.32, 0.6, noise(R.xy * 15.0 + sd) * 0.6 + noise(R.xz * 31.0 + sd) * 0.4);
      col = mix(col, vec3(0.92, 0.945, 0.98), up * uWx.z * 0.85); gloss *= 1.0 - up * uWx.z;
    }
  }
  col = lin(col);
  float fl = info.z;
  float sh = shade(vPos, N);
  float nl = dot(N, uSun);
  float key = max(0.0, (nl + wrap) / (1.0 + wrap));
  // A bare head up close is lit like a face, not like a statue: no hard edge from his own hair.
  if (m == 13 && outfit > 0.5) { sh = mix(1.0, sh, 0.25); key *= 0.9; }
  key *= sh;
  float fill = max(0.0, dot(N, uFill));
  vec3 amb = mix(uGround, uSky, N.z * 0.5 + 0.5);
  // The turf throws a little green back up at him, and feet sit in their own shade.
  float occ = mix(0.62, 1.0, smoothstep(0.0, 0.9, vPos.z));
  vec3 c = col * (uSunCol * key + uFillCol * fill + amb * occ);
  vec3 H = normalize(uSun + V);
  float sp = pow(max(0.0, dot(N, H)), rough) * spec * sh * step(0.0, nl);
  vec3 H2 = normalize(uFill + V);
  sp += pow(max(0.0, dot(N, H2)), rough) * spec * 0.6;
  c += (uSunCol * 0.55) * sp;
  float fr = pow(1.0 - max(0.0, dot(N, V)), 4.0);
  if (gloss > 0.0) {
    // The bowl reflected in it: a band of lights over a dark crowd over turf.
    vec3 r = reflect(-V, N);
    float band = smoothstep(0.24, 0.34, r.z) * smoothstep(0.62, 0.42, r.z);
    float bulbs = smoothstep(0.55, 0.95, sin(atan(r.x, r.y) * 14.0)) * band;
    // A second bank of rectangular floodlights, filtered out at game-camera distance.
    if (m == 2 || m == 10) {
      float az = atan(r.x, r.y) * 1.91;
      float banks = 1.0 - smoothstep(0.24, 0.33, abs(fract(az) - 0.5));
      float horizon = smoothstep(0.04, 0.26, r.z) * (1.0 - smoothstep(0.32, 0.53, r.z));
      float bars = smoothstep(0.0, 0.5, cos(az * 63.0)) * smoothstep(0.0, 0.4, sin(r.z * 92.0));
      float closeUp = 1.0 - smoothstep(0.003, 0.015, length(rx) + length(ry));
      c += vec3(0.7, 0.87, 1.0) * banks * horizon * (0.12 + closeUp * bars * 1.4);
      if (m == 10) c += mix(vec3(0.01, 0.025, 0.065), vec3(0.13, 0.36, 0.62), horizon);
    }
    vec3 env = mix(uGround * 0.6, uSky * 1.1, smoothstep(-0.1, 0.6, r.z)) + uSunCol * bulbs * 0.6;
    c += env * gloss * (0.05 + 0.55 * fr);
  }
  c += uFillCol * fr * 0.34 * smoothstep(0.1, 1.2, vPos.z);
  if (outfit < 0.5) {
    // Lift the silhouette in shadow and retain saturated team colours in sunlight.
    float lightBand = smoothstep(0.20,0.34,key + fill * 0.34);
    c *= mix(vec3(0.56,0.60,0.74),vec3(1.13,1.09,1.03),lightBand);
    c += vec3(0.19, 0.32, 0.51) * fr * smoothstep(0.3, 1.6, vPos.z);
    c = max(vec3(0.0), mix(vec3(dot(c, vec3(0.21, 0.72, 0.07))), c, 1.17));
  }
  // On fire: he glows from the edges in, and flickers.
  if (info.w > 0.0) {
    float fk = 0.7 + 0.3 * sin(uTime * 23.0 + vPos.z * 7.0) * noise(vPos.xz * 3.0 + uTime * 5.0);
    c += vec3(2.2, 0.62, 0.08) * (fr * 1.7 + 0.12) * fk * info.w;
  }
  c = mix(c, vec3(1.7), fl);
  o = vec4(tone(fogged(c, vPos)), 1.0);
}`;

// =================================================================================================

export const FIELD_VS = `${HEAD}
in vec3 aPos; uniform mat4 uVP; out vec3 vPos;
void main() { vPos = aPos; gl_Position = uVP * vec4(aPos, 1.0); }`;

export const FIELD_FS = `${HEAD}${LIGHT}
in vec3 vPos; out vec4 o;
uniform sampler2D uPaint; uniform float uTime; uniform vec4 uLines; uniform vec3 uSurround; uniform float uIce; uniform float uWet; uniform float uSnow; uniform float uShade; uniform float uRain; uniform sampler2D uTrack; uniform vec4 uTrackAt; uniform float uMud; uniform float uWhite; uniform float uDrift; uniform vec4 uOutAir; uniform vec4 uOutSnow;
float trod(vec2 p) { float y = uTrackAt.w < 0.0 ? 100.0 - p.y : p.y; return texture(uTrack, vec2((p.x - uTrackAt.x) / uTrackAt.z, (y - uTrackAt.y) / abs(uTrackAt.w))).r; }
float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
// Coverage of a line of half-width h centred at 0, filtered so it thins to nothing instead of crawling.
float lineAt(float d, float h, float w) { return clamp((h - abs(d)) / w + 0.5, 0.0, 1.0) * min(1.0, 2.0 * h / w + 0.12); }
void main() {
  vec2 p = vPos.xy;
  vec2 fw = fwidth(p) + 1e-5;
  float px = max(fw.x, fw.y);
  bool on = p.x > 0.0 && p.x < 53.33 && p.y > -10.0 && p.y < 110.0;
  vec3 V = normalize(uEye - vPos);

  // --- grass -------------------------------------------------------------------------------
  float st = smoothstep(-0.06, 0.06, sin((p.y + 10.0) * 3.14159265 / 5.0) * 0.5);
  vec3 g = mix(vec3(0.047, 0.262, 0.172), vec3(0.112, 0.372, 0.208), st);
  // Mown toward you it is pale, away from you dark: the stripe is the nap, so it leans on the light.
  float big = noise(p * 0.16) * 0.6 + noise(p * 0.55 + 9.0) * 0.4;
  float crossCut = smoothstep(-0.1, 0.1, sin((p.x - 26.665) * 0.589));
  g *= (0.84 + big * 0.32) * mix(0.91, 1.07, crossCut);
  float n1 = noise(p * vec2(9.0, 6.0)), n2 = noise(p * vec2(34.0, 21.0)), n3 = noise(p * vec2(90.0, 52.0));
  float a1 = clamp(1.0 - px * 5.0, 0.0, 1.0), a2 = clamp(1.0 - px * 15.0, 0.0, 1.0), a3 = clamp(1.0 - px * 40.0, 0.0, 1.0);
  float tex = (n1 - 0.5) * 0.24 * a1 + (n2 - 0.5) * 0.36 * a2 + (n3 - 0.5) * 0.42 * a3;
  // Directional blades break up the mowing stripes within a few yards of the camera.
  float fibre = noise(vec2(p.x * 69.0 + p.y * 15.0, p.y * 17.0));
  tex += (fibre - 0.5) * 0.52 * a2;
  g *= 1.0 + tex;
  // Chewed up between the hashes, where the game is played.
  float wear = smoothstep(0.52, 0.86, noise(p * 0.4 + 4.0) * 0.6 + noise(p * 1.7) * 0.4) * smoothstep(17.0, 5.0, abs(p.x - 26.66)) * (on ? 1.0 : 0.0);
  g = mix(g, vec3(0.27, 0.235, 0.12) * (1.0 + tex), wear * 0.42);
  if (!on) g = mix(g * 0.72, uSurround, 0.0);
  // Out past the open end it is a parking lot.
  g = mix(g, vec3(0.13, 0.135, 0.145), smoothstep(126.0, 128.0, p.y));
  if (uIce > 0.5) g = mix(vec3(0.62, 0.77, 0.86), vec3(0.72, 0.85, 0.93), st) * (0.95 + big * 0.1);

  // The longer it rains the further the mud spreads: out from the middle, a patch at a time, until the
  // patches meet. The paint goes with it, but never so much that you cannot read a yard line.
  float soup = 0.0;
  if (uMud > 0.0 && uIce < 0.5) {
    float churn = noise(p * 0.2 + 11.0) * 0.46 + noise(p * 0.85 + 3.0) * 0.34 + n1 * 0.2 * a1 + 0.1 * (1.0 - a1);
    churn += 0.3 * smoothstep(25.0, 5.0, abs(p.x - 26.66)) - 0.12;
    soup = smoothstep(1.02 - uMud * 0.56, 1.2 - uMud * 0.56, churn) * (on ? 1.0 : 0.6) * smoothstep(114.0, 111.0, p.y);
    g = mix(g, vec3(0.27, 0.185, 0.095) * (0.82 + 0.36 * n1 + tex * 1.3), soup * 0.88);
  }
  // Where they have been. Dry, it is a scuff; wet, it is mud; in snow, it is a hole with a rim to it.
  float tr = trod(p);
  vec2 slope = vec2(trod(p + vec2(0.09, 0.0)) - trod(p - vec2(0.09, 0.0)), trod(p + vec2(0.0, 0.09)) - trod(p - vec2(0.0, 0.09)));
  if (uIce < 0.5) {
    g = mix(g, vec3(0.2, 0.17, 0.09) * (1.0 + tex), tr * (on ? 0.4 : 0.25) * (1.0 - uSnow));
    g = mix(g, vec3(0.15, 0.108, 0.06) * (1.0 + tex * 1.4), smoothstep(0.12, 0.75, tr) * min(1.0, uWet * 1.15) * 0.88);
  }
  g *= 1.0 - 0.3 * uWet;
  // Standing water in the low places, worst where it is chewed up.
  float pud = uWet * smoothstep(0.62, 0.86, noise(p * vec2(0.55, 0.32) + 3.0) * 0.55 + noise(p * 1.3 + 1.7) * 0.3 + n1 * 0.15);
  // A deep enough hole fills up.
  pud = max(pud, uWet * uWet * smoothstep(0.55, 0.95, tr) * 0.75);
  pud = max(pud, uWet * soup * smoothstep(0.5, 0.72, noise(p * vec2(1.1, 0.7) + 21.0)) * 0.42);
  g = mix(g, vec3(0.10, 0.115, 0.08), pud * 0.6);
  float snow = 0.0;
  if (uSnow > 0.0) {
    float drift = noise(p * 0.13 + 2.0) * 0.5 + noise(p * 0.5) * 0.3 + n1 * 0.2;
    snow = smoothstep(1.02 - uSnow * 1.05, 1.22 - uSnow * 1.05, drift);
    if (on && p.y > -0.6 && p.y < 100.6) {
      // The crew keeps shoveling the lines, so there is always a strip of green with paint in it.
      float dug = min(abs(fract(p.y / 5.0 + 0.5) - 0.5) * 5.0, 9.0);
      snow *= mix(0.12, 1.0, smoothstep(0.32, 0.62, dug + (n1 - 0.5) * 0.25));
      // Where the game is played it is trodden thin.
      snow *= 1.0 - 0.45 * smoothstep(0.45, 0.8, noise(p * 0.7 + 8.0)) * smoothstep(20.0, 6.0, abs(p.x - 26.66));
    }
    float hole = smoothstep(0.1, 0.8, tr);
    snow *= 1.0 - 0.86 * hole;
    // Its near wall is in blue shade and its far one catches the light.
    float wall = clamp((slope.y * 0.8 + slope.x * 0.5) * 1.4, -1.0, 1.0);
    g = mix(g, vec3(0.80, 0.845, 0.90) * (0.94 + big * 0.08 + tex * 0.35) * (1.0 + 0.3 * wall) * mix(vec3(1.0), vec3(0.8, 0.88, 1.0), smoothstep(0.02, 0.25, tr)), snow * 0.96);
  }

  // --- paint -------------------------------------------------------------------------------
  vec4 t = texture(uPaint, vec2(p.x / 53.33, 1.0 - (p.y + 10.0) / 120.0));
  float chalk = 0.0;
  float grain = 0.93 + tex * 0.65;
  if (on) {
    vec3 tc = t.a > 0.001 ? t.rgb / max(t.a, 0.001) : vec3(1.0);
    g = mix(g, tc * grain, t.a * 0.93 * (0.94 + tex * 0.2) * (1.0 - snow * 0.62) * (1.0 - soup * 0.58));
    if (p.y > -0.3 && p.y < 100.3) {
      float five = abs(fract(p.y / 5.0 + 0.5) - 0.5) * 5.0;
      chalk = max(chalk, lineAt(five, 0.075, fw.y) * (1.0 - t.a * 0.88));
      // The one-yard ticks: at the hashes, and inside each sideline.
      float one = abs(fract(p.y + 0.5) - 0.5);
      float tick = lineAt(one, 0.05, fw.y);
      float at = max(max(lineAt(p.x - 17.8, 0.34, fw.x), lineAt(p.x - 35.53, 0.34, fw.x)), max(lineAt(p.x - 0.75, 0.33, fw.x), lineAt(p.x - 52.58, 0.33, fw.x)));
      chalk = max(chalk, tick * at * smoothstep(0.35, 0.12, fw.y));
    }
    chalk = max(chalk, max(lineAt(p.y, 0.16, fw.y), lineAt(p.y - 100.0, 0.16, fw.y)));
  } else {
    // The white border, and the coaches' box outside it.
    float bx = max(max(-p.x, p.x - 53.33), max(-10.0 - p.y, p.y - 110.0));
    chalk = max(chalk, clamp((1.9 - bx) / px + 0.5, 0.0, 1.0));
    chalk = max(chalk, lineAt(bx - 3.6, 0.07, px) * step(p.y, 78.0) * step(22.0, p.y) * 0.7);
  }
  g = mix(g, mix(vec3(0.93, 0.95, 0.92), vec3(0.8, 0.74, 0.64), soup * 0.6) * grain, chalk * (0.94 - 0.3 * soup));
  g = lin(g);

  // --- light -------------------------------------------------------------------------------
  vec3 N = normalize(vec3((n2 - 0.5) * 0.25 * a2, (n1 - 0.5) * 0.25 * a1, 1.0));
  if (uIce > 0.5) N = vec3(0.0, 0.0, 1.0);
  N = normalize(N + vec3(slope * (0.5 * uWet + 0.7 * step(0.01, uSnow)), 0.0) * a1);
  N = normalize(mix(N, vec3(0.0, 0.0, 1.0), pud * 0.9));
  float sh = shade(vPos, vec3(0.0, 0.0, 1.0));
  // Clouds going over the sun: the shadow of one crosses the field every so often.
  if (uShade > 0.0) { vec2 q = (p + vec2(uTime * 2.6, uTime * 1.3)) * 0.021; sh *= 1.0 - uShade * smoothstep(0.46, 0.62, noise(q) * 0.75 + noise(q * 2.7) * 0.25); }
  vec3 c = g * (uSunCol * max(0.0, dot(N, uSun)) * sh + uFillCol * max(0.0, dot(N, uFill)) * 0.8 + uSky * 1.05);
  // Sheen: the lights catching the nap at a low angle.
  vec3 H = normalize(uSun + V);
  c += uSunCol * pow(max(0.0, dot(N, H)), uIce > 0.5 ? 90.0 : 12.0) * (uIce > 0.5 ? 0.5 : 0.022) * sh;
  if (uWet > 0.0) {
    c += uSunCol * pow(max(0.0, dot(N, H)), 46.0) * 0.16 * uWet * sh;
    float fr = pow(1.0 - max(0.0, V.z), 3.0);
    // Drops landing: little rings opening in the puddles.
    vec2 cell = floor(p * 2.2); float hit = hash(cell + floor(uTime * 2.0 + hash(cell)));
    float ring = abs(length(fract(p * 2.2) - 0.5) - fract(uTime * 2.0 + hash(cell)) * 0.45);
    float drop = step(0.6, hit) * smoothstep(0.06, 0.0, ring) * (1.0 - fract(uTime * 2.0 + hash(cell))) * a1;
    // The lights, pulled into long streaks toward you by the ripples.
    float gl = noise(vec2(p.x * 1.1, p.y * 0.12 + uTime * 0.15)) * 0.6 + noise(vec2(p.x * 3.1, p.y * 0.5 - uTime * 0.6)) * 0.4;
    c = mix(c, uSky * (0.2 + 0.75 * gl) + uSunCol * 0.10 * smoothstep(0.6, 0.85, gl), pud * (0.06 + 0.5 * fr)) + uSky * pud * drop * 0.35 * uRain;
    // Sheets of it, blowing across the grass.
    float sheet = noise(vec2(p.x * 0.09 + uTime * 0.9, p.y * 0.05 - uTime * 0.25) + noise(p * 0.2) * 0.8);
    c += (uSky * 0.09 + uSunCol * 0.012) * smoothstep(0.52, 0.85, sheet) * uRain;
  }
  if (uWhite > 0.0) {
    // Loose snow running along the ground in ropes.
    float rope = noise(vec2(p.x * 0.16 + uDrift * 0.42, p.y * 0.9 + noise(p * 0.12) * 5.0)) * 0.6 + noise(vec2(p.x * 0.5 + uDrift * 1.1, p.y * 2.3)) * 0.4;
    c = mix(c, (uSky * 1.5 + uSunCol * 0.3) * 0.62, smoothstep(0.42, 0.8, rope) * uWhite * 0.6);
  }
  float edge = length((p - vec2(26.66, 50.0)) / vec2(62.0, 98.0));
  c *= 1.0 - 0.32 * smoothstep(0.55, 1.15, edge);

  // --- the broadcast lines, laid under everybody ---------------------------------------------
  if (on) {
    if (uLines.x > -50.0) { float l = lineAt(p.y - uLines.x, 0.13, fw.y); c = mix(c, vec3(0.008, 0.25, 1.35), l * 0.8 * uLines.z); }
    if (uLines.y > -50.0) { float l = lineAt(p.y - uLines.y, 0.17, fw.y); float gl = exp(-abs(p.y - uLines.y) * 2.4) * 0.12;
      c = mix(c, vec3(1.0, 0.68, 0.02) * (0.88 + 0.12 * sin(uTime * 4.0)), clamp(l * 0.92 + gl, 0.0, 1.0) * uLines.w); }
  }
  c = fogged(c, vPos);
  // Past the glass wall it is outdoors, whatever it is like in here.
  if (uOutAir.a > 0.0 && p.y > uOutSnow.w) c = mix(mix(c * 0.6, uOutSnow.rgb, uOutSnow.r > 0.0 ? 0.85 : 0.0), uOutAir.rgb, 1.0 - exp(-length(vPos - uEye) * uOutAir.a));
  o = vec4(tone(c), 1.0);
}`;

// =================================================================================================

/** Concrete, steel, benches, desks: position, normal, colour. A colour over 1 is a light source. */
export const PROP_VS = `${HEAD}
in vec3 aPos; in vec3 aNrm; in vec3 aCol;
uniform mat4 uVP; uniform mat4 uModel;
out vec3 vPos; out vec3 vNrm; out vec3 vCol;
void main() { vec4 w = uModel * vec4(aPos, 1.0); vPos = w.xyz; vNrm = mat3(uModel) * aNrm; vCol = aCol; gl_Position = uVP * w; }`;

export const PROP_FS = `${HEAD}${LIGHT}
in vec3 vPos; in vec3 vNrm; in vec3 vCol; out vec4 o; uniform float uAlpha; uniform float uGloss;
void main() {
  vec3 N = normalize(vNrm); if (!gl_FrontFacing) N = -N;
  float glow = max(max(vCol.r, vCol.g), vCol.b);
  if (glow > 1.01) { o = vec4(tone(fogged(vCol, vPos)), 1.0) * uAlpha; return; }
  vec3 V = normalize(uEye - vPos);
  float sh = shade(vPos, N);
  // Rain darkens concrete and puts a shine on it; snow sits on whatever is flat enough to hold it.
  vec3 alb = lin(vCol) * (1.0 - 0.38 * uWx.x);
  float flat_ = smoothstep(0.55, 0.85, N.z);
  alb = mix(alb, vec3(0.74, 0.79, 0.88), flat_ * uWx.z * 0.92);
  vec3 c = alb * (uSunCol * max(0.0, dot(N, uSun)) * sh + uFillCol * max(0.0, dot(N, uFill)) + mix(uGround, uSky, N.z * 0.5 + 0.5));
  c += uSunCol * pow(max(0.0, dot(N, normalize(uSun + V))), 50.0) * 0.35 * uGloss * sh;
  float fr = pow(1.0 - max(0.0, dot(N, V)), 5.0);
  c += uSky * (fr * uGloss + (0.03 + 0.3 * fr) * uWx.x * flat_);
  o = vec4(tone(fogged(c, vPos)), 1.0) * uAlpha;
}`;

/** Screens and boards: position, uv, and which texture region scrolls. */
export const SCREEN_VS = `${HEAD}
in vec3 aPos; in vec2 aUv; uniform mat4 uVP; uniform vec2 uScroll; uniform float uBob; uniform float uTime; out vec2 vUv; out vec3 vPos;
void main() {
  vUv = aUv + uScroll; vPos = aPos;
  // A sign goes up and down with whoever is holding it. Six vertices to a sign.
  float id = float(gl_VertexID / 6);
  if (uBob > 0.0) vPos.z += uBob * sin(uTime * (2.2 + fract(id * 0.37) * 2.6) + id * 2.4);
  gl_Position = uVP * vec4(vPos, 1.0);
}`;

export const SCREEN_FS = `${HEAD}${LIGHT}
in vec2 vUv; in vec3 vPos; out vec4 o; uniform sampler2D uTex; uniform float uGlow; uniform float uDots; uniform float uFlip;
void main() {
  vec3 c = lin(texture(uTex, uFlip > 0.5 ? vec2(vUv.x, 1.0 - vUv.y) : vUv).rgb);
  if (uDots > 0.0) {
    vec2 g = vUv * vec2(textureSize(uTex, 0)) * uDots;
    vec2 q = fract(g) - 0.5; float w = max(fwidth(g.x), fwidth(g.y));
    float dot1 = smoothstep(0.5, 0.2, length(q));
    c *= mix(0.45 + 1.0 * dot1, 0.9, clamp(w * 1.4, 0.0, 1.0));
  }
  c = uGlow > 0.0 ? c * uGlow : c * (uSunCol * 0.55 * rim(vPos) + uSky);
  o = vec4(tone(fogged(c, vPos)), 1.0);
}`;

// =================================================================================================

/**
 * The crowd. Each fan is a cut-out that always faces you: head, shoulders, and arms that go up when
 * there is something to shout about. Real geometry rather than a texture, so it is antialiased.
 */
export const CROWD_VS = `${HEAD}
in vec3 aPos;                 // x, z in fan space, part: 0 body, 1 head, 2 arm
in vec4 aFan; in vec4 aLook;  // where + phase; shirt rgb + skin tone
uniform mat4 uVP; uniform vec3 uEye; uniform float uTime; uniform float uMood; uniform float uAwayMood; uniform vec3 uWx; uniform vec3 uKey; uniform vec3 uKeySun; uniform vec4 uFog; uniform vec3 uSun; uniform vec4 uRim; uniform vec4 uRimBox;
out vec3 vCol;
vec3 lin(vec3 c) { return c * c * (c * 0.305306011 + 0.682171111) + c * 0.012522878; }
void main() {
  float ph = fract(aFan.w);
  float keen = fract(aFan.w * 7.13);
  // Whoever came with the visitors is numbered from 128 up, and is pleased by different things.
  float mood = aFan.w > 100.0 ? uAwayMood : uMood;
  float up = clamp(mood * 1.35 - keen * 0.9, 0.0, 1.0);
  float jump = up * abs(sin(uTime * (5.5 + ph * 3.0) + ph * 6.28)) * 0.24;
  float sway = sin(uTime * (0.8 + ph) + ph * 40.0) * 0.03;
  vec3 at = aFan.xyz;
  vec2 to = uEye.xy - at.xy; to /= max(length(to), 1e-3);
  vec3 side = vec3(-to.y, to.x, 0.0);
  float x = aPos.x, z = aPos.y;
  if (aPos.z > 1.5) {
    // Hands: in the lap, or in the air.
    float wave = sin(uTime * 9.0 + ph * 30.0) * 0.07 * up;
    z = mix(z * 0.12 + 0.34, z, up); x += wave;
    x *= mix(0.9, 1.0, up);
  }
  float stand = up * 0.3;
  vec3 P = at + side * (x + sway) + vec3(0.0, 0.0, z + jump + stand);
  float t = aLook.w;
  vec3 skin = mix(vec3(0.87, 0.66, 0.53), vec3(0.3, 0.18, 0.12), t);
  vec3 shirt = aLook.rgb;
  float hat = step(0.62, fract(aFan.w * 3.7));
  // Rain: out come the ponchos, hood and all. Clear ones, yellow ones, and the odd bright one.
  float pon = step(fract(aFan.w * 5.9), uWx.x);
  float pk = fract(aFan.w * 11.3);
  shirt = mix(shirt, pk < 0.45 ? mix(shirt, vec3(0.78, 0.82, 0.88), 0.62) : pk < 0.75 ? vec3(0.86, 0.74, 0.2) : vec3(0.3, 0.42, 0.62), pon);
  hat = max(hat, pon);
  vec3 c = aPos.z > 1.5 ? mix(shirt, skin, step(0.75, aPos.y)) : aPos.z > 0.5 ? (aPos.y > 0.76 ? mix(vec3(0.09, 0.06, 0.05), shirt * 0.8, hat) : skin) : shirt * (0.62 + 0.45 * smoothstep(0.05, 0.6, aPos.y));
  // Snow settles on a hat and a pair of shoulders.
  c = mix(c, vec3(0.9, 0.93, 0.97), uWx.y * 0.8 * (aPos.z > 1.5 ? 0.0 : aPos.z > 0.5 ? smoothstep(0.78, 0.86, aPos.y) : smoothstep(0.42, 0.6, aPos.y)));
  // A phone light or a flashbulb now and then, more when it is loud.
  float spark = step(0.9988 - mood * 0.0025, fract(ph * 91.7 + floor(uTime * 9.0 + ph * 13.0) * 0.61803));
  // The low sun picks out whoever it can still reach over the far side of the roof.
  float lit = 0.0;
  if (uKeySun.r > 0.0) {
    vec2 t = (vec2(uSun.x > 0.0 ? uRimBox.y : uRimBox.x, uSun.y > 0.0 ? uRimBox.w : uRimBox.z) - P.xy) / (uSun.xy + vec2(1e-4));
    float s = min(t.x, t.y), top = uRim.y;
    if (uRim.z > 0.0 && uSun.y > 0.0 && t.y < t.x) { s = (uRim.w - P.y) / uSun.y; top = uRim.z; }
    lit = s < 0.0 ? 1.0 - uRim.x : mix(1.0, smoothstep(-1.1, 1.1, P.z + s * uSun.z - top), uRim.x);
    // Whoever has it behind them is only a bright edge.
    lit *= smoothstep(-0.75, 0.55, dot(to, normalize(uSun.xy + vec2(1e-4)))) * 0.92 + 0.08;
  }
  vec3 q = lin(c) * (uKey + uKeySun * lit) * (0.72 + 0.5 * fract(aFan.w * 5.3));
  if (aPos.z > 0.5 && aPos.z < 1.5) q += spark * vec3(5.0);
  float d = length(P - uEye);
  q = mix(q, uFog.rgb, 1.0 - exp(-d * uFog.a * 1.25));
  vCol = q * vec3(0.58, 0.62, 0.74) + vec3(0.004, 0.009, 0.024);
  gl_Position = uVP * vec4(P, 1.0);
}`;

export const CROWD_FS = `${HEAD}
in vec3 vCol; out vec4 o;
vec3 tone(vec3 c) { c *= 0.8; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }
void main() { o = vec4(tone(vCol), 1.0); }`;

// =================================================================================================

export const SKY_VS = `${HEAD}
in vec3 aPos; uniform mat4 uVP; uniform vec3 uEye; out vec3 vDir;
void main() { vDir = aPos; vec4 p = uVP * vec4(uEye + aPos * 380.0, 1.0); gl_Position = p; }`;

export const SKY_FS = `${HEAD}
in vec3 vDir; out vec4 o; uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uLow; uniform float uStars; uniform float uTime; uniform float uCloud; uniform float uCover; uniform float uRoof; uniform float uFlash; uniform float uBolt; uniform vec3 uDisc; uniform vec4 uHalo; uniform float uDusk; uniform vec4 uLand; uniform float uLit; uniform float uHaze; uniform vec3 uFogC; uniform float uFall; uniform float uGust;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
vec3 tone(vec3 c) { c *= 0.8; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }
float sq(float x) { return x * x; }
float fbm(vec2 p) { float a = 0.0, s = 0.5; for (int i = 0; i < 5; i++) { a += s * noise(p); p = p * 2.03 + 7.1; s *= 0.5; } return a; }
void main() {
  vec3 d = normalize(vDir);
  float h = max(0.0, d.z);
  vec3 haze_ = tone(uFogC);
  if (uRoof > 0.5) {
    // Trusses both ways across lit panels, and a bright strip down the middle.
    vec2 r = d.xy / (h + 0.3);
    vec2 w = fwidth(r) + 1e-4;
    vec2 big = abs(fract(r * 1.5) - 0.5), fine = abs(fract(r * 6.0) - 0.5);
    float beam = max(smoothstep(0.045 + w.x * 1.5, 0.045, big.x), smoothstep(0.045 + w.y * 1.5, 0.045, big.y));
    float rib = max(smoothstep(0.06 + w.x * 6.0, 0.05, fine.x), smoothstep(0.06 + w.y * 6.0, 0.05, fine.y)) * clamp(0.12 / max(w.x * 6.0, w.y * 6.0), 0.0, 1.0);
    vec3 pan = mix(uLow, mix(uMid, uTop, smoothstep(0.3, 0.9, h)), smoothstep(0.02, 0.28, h)) * (0.9 + 0.2 * hash(floor(r * 1.5)));
    pan += uTop * 1.1 * smoothstep(0.16, 0.12, abs(r.x));
    o = vec4(mix(pan, uLow * 0.8, max(beam * 0.9, rib * 0.35)), 1.0);
    return;
  }
  // How near the sun this bit of sky is, going round: a sunset is on one side of the world.
  float round_ = 0.5 + 0.5 * dot(normalize(d.xy + vec2(1e-4)), normalize(uDisc.xy + vec2(1e-4)));
  float west = mix(1.0, 0.34 + 0.66 * round_ * round_, uDusk);
  vec3 lo = mix(mix(uMid, uLow, 0.45), uLow, west);
  // Layers of dusty air lying along the horizon, so the colour does not come up in one even wash.
  float lay = uDusk * (noise(vec2(d.x * 3.0 / (h + 0.4), h * 46.0)) - 0.5) * 0.05;
  vec3 c = mix(lo, uMid, smoothstep(0.0, mix(0.16, 0.19, uDusk), h + lay));
  c = mix(c, uTop, smoothstep(mix(0.12, 0.11, uDusk), mix(0.65, 0.5, uDusk), h));
  float toward = max(0.0, dot(d, normalize(uDisc)));
  c += uHalo.rgb * uHalo.a * (pow(toward, 9.0) * 0.22 + pow(toward, 60.0) * 0.4 + pow(toward, 500.0) * 0.35);
  vec2 q = d.xy / (h + 0.12);
  // Once round the horizon with no join in it: straight ahead this is (across, up), like an angle would be.
  vec2 rd = normalize(d.xy + vec2(1e-5));
  float cl = smoothstep(0.45 - uCover * 0.42, 0.85 - uCover * 0.1, fbm(q * 1.3 + uTime * 0.004));
  // Long thin bars of it across the sunset, in front of whatever else is up there.
  float bars = fbm(rd * 5.5 + vec2(uTime * 0.003, h * 44.0 + 4.0) + fbm(q * 0.7) * 0.8);
  bars = smoothstep(0.47, 0.66, bars) * smoothstep(0.004, 0.03, h) * smoothstep(0.5, 0.16, h) * uDusk * (1.0 - uCover);
  // Low light gets underneath the clouds and sets fire to them, brightest toward the sun.
  float near_ = pow(toward, 5.0);
  vec3 lit_ = mix(uMid * 0.8 + vec3(0.12, 0.02, 0.05), min(vec3(1.0), uHalo.rgb * 1.1 + vec3(0.12, 0.16, 0.16)), 0.25 + 0.75 * near_);
  vec3 puff = mix(mix(uLow * 1.25, vec3(0.95), uCloud), lit_, uDusk * step(0.001, uHalo.a));
  c = mix(c, puff, cl * smoothstep(0.012, 0.13, h) * (0.25 + 0.5 * max(uCloud, 0.7 * uDusk)));
  float under = fbm(rd * 5.5 + vec2(uTime * 0.003, h * 44.0 + 4.35) + fbm(q * 0.7) * 0.8);
  c = mix(c, mix(uMid * 0.55, lit_, smoothstep(0.42, 0.62, under)), bars * 0.72);
  // The sun itself, a soft-edged coin, dimmer and redder as it goes.
  c = mix(c, min(vec3(1.0), uHalo.rgb * 0.45 + 0.62), smoothstep(0.99915, 0.9996, toward) * min(1.0, uHalo.a * 1.8) * (1.0 - cl * 0.6) * (1.0 - bars * 0.55) * step(0.001, uHalo.a));
  float az0 = atan(d.x, d.y);
  // Fair-weather cumulus: flat underneath, piled up and bright on top, sailing along with the wind.
  float fair = uCloud * (1.0 - uDusk) * (1.0 - uLit) * (1.0 - uCover);
  if (fair > 0.02) {
    vec2 k = rd * 4.2 + vec2(uTime * 0.0035 + uLand.w, h * 15.0);
    float body = fbm(k + fbm(k * 2.1) * 0.55), over = fbm(k + vec2(-0.05, 0.3) + fbm(k * 2.1) * 0.55);
    float m = smoothstep(0.52, 0.62, body) * smoothstep(0.012, 0.035, h) * smoothstep(0.6, 0.2, h);
    c = mix(c, mix(vec3(0.7, 0.76, 0.84), vec3(1.0, 0.99, 0.97), smoothstep(0.02, 0.16, body - over + 0.05)), m * fair);
  }
  // Overcast is a ceiling with weight to it: dark bellies, torn edges, all of it moving.
  if (uCover > 0.0) {
    vec2 k = rd * 2.6 + vec2(uTime * 0.006 + uGust * 0.0025, h * 8.0 - uTime * 0.002);
    float roll = fbm(k + vec2(fbm(k * 1.7 + uTime * 0.01), fbm(k * 1.3 + 5.0)) * 1.1);
    c *= 1.0 + uCover * (0.55 + 0.45 * uFall) * (roll - 0.52) * 1.7;
    // Rain hanging in curtains under it, a mile off.
    float veil = noise(rd * 7.0 - vec2(uTime * 0.012 + uGust * 0.004, 0.0)) * noise(vec2(az0 * 90.0 + h * 26.0, h * 2.5 + uTime * 0.6)) ;
    c = mix(c, haze_ * 0.85, uFall * smoothstep(0.14, 0.5, veil) * smoothstep(0.2, 0.02, h) * 0.75);
  }
  // Stars: a few bright ones that shimmer, and the town's own glow washing them out low down.
  vec2 sg = vec2(az0 * 95.0, h * 110.0); vec2 sc = floor(sg);
  float st = step(0.985, hash(sc)) * smoothstep(0.34, 0.0, length(fract(sg) - 0.5 - (vec2(hash(sc + 1.0), hash(sc + 2.0)) - 0.5) * 0.4));
  c += uStars * st * (1.0 - cl) * smoothstep(0.03, 0.16, h) * (0.35 + 0.65 * hash(sc + 3.0)) * (0.75 + 0.25 * sin(uTime * (1.0 + 3.0 * hash(sc + 4.0)) + hash(sc) * 40.0)) * vec3(0.92, 0.96, 1.0);
  c += uLit * (1.0 - uHaze) * vec3(0.16, 0.095, 0.05) * (0.3 + 0.7 * uLand.y) * exp(-h * 17.0) * (0.45 + 0.55 * exp(-sq((az0 - 0.2) / 0.5)));
  if (uStars > 0.2) {
    // The moon, not quite full, up over the right-hand corner.
    vec3 mn = normalize(vec3(0.335, 0.93, 0.118)); vec3 mx = normalize(cross(mn, vec3(0.0, 0.0, 1.0))); vec3 my = cross(mx, mn);
    vec2 mp = vec2(dot(d, mx), dot(d, my)) / 0.0125; float mr = length(mp);
    float disc = smoothstep(1.0, 0.93, mr) * step(0.0, dot(d, mn));
    float seas = 0.8 + 0.28 * noise(mp * 2.1 + 4.0) - 0.14 * smoothstep(0.45, 0.62, noise(mp * 1.4 + 9.0));
    float phase = smoothstep(-0.12, 0.3, mp.x * 0.75 + mp.y * 0.35 + 0.62 * sqrt(max(0.0, 1.0 - mr * mr)));
    float up = smoothstep(0.35, 0.9, uStars);
    c = mix(c, vec3(1.0, 0.97, 0.88) * seas * (0.12 + 0.88 * phase), disc * up * (1.0 - cl * 0.5));
    c += vec3(0.5, 0.56, 0.7) * up * step(0.0, dot(d, mn)) * (0.3 * exp(-max(0.0, mr - 1.0) * 0.55) + 0.1 * exp(-mr * 0.13)) * (1.0 - disc);
  }
  // The blimp. It takes a quarter of an hour to get across, and it stays home in bad weather.
  float calm = (1.0 - smoothstep(0.55, 0.8, uCover)) * (1.0 - smoothstep(0.2, 0.45, uHaze));
  if (calm > 0.01) {
    vec2 b = vec2(az0 - 0.3 * sin(uTime * 0.0065 + uLand.w), h - 0.108 - 0.003 * sin(uTime * 0.11)) / 0.03;
    if (cos(uTime * 0.0065 + uLand.w) < 0.0) b.x = -b.x;                // nose first, whichever way it is going
    float bw = fwidth(b.x) + 1e-3;
    float hull = length(b * vec2(1.0, 3.4 + 0.7 * smoothstep(0.0, -1.0, b.x))) - 1.0;
    float fin = max(abs(b.x + 0.88) - 0.16, abs(b.y) - 0.32 + (b.x + 0.72) * 0.5);
    float car = max(abs(b.x - 0.12) - 0.17, abs(b.y + 0.33) - 0.05);
    float day_ = 1.0 - uLit;
    vec3 skin = mix(vec3(0.2, 0.21, 0.26), mix(vec3(0.86, 0.88, 0.92), lit_, uDusk * 0.6), day_) * (0.62 + 0.55 * smoothstep(-0.3, 0.25, b.y));
    float strip = step(abs(b.y + 0.02), 0.085) * step(abs(b.x), 0.62);
    // By day a painted stripe, by night a board of lights with something always going by on it.
    skin = mix(skin, mix(vec3(0.75, 0.1, 0.1), vec3(1.0, 0.75, 0.25) * (0.35 + 0.65 * step(0.42, hash(floor(vec2(b.x * 16.0 + floor(uTime * 5.0), b.y * 24.0))))), uLit), strip);
    c = mix(c, vec3(0.1, 0.1, 0.13), smoothstep(bw, -bw, min(fin, car)) * calm);
    c = mix(c, skin, smoothstep(bw, -bw, hull) * calm);
    c += vec3(1.0, 0.12, 0.08) * smoothstep(0.12, 0.0, length(b - vec2(-0.95, 0.3))) * step(0.6, fract(uTime * 0.7)) * calm;
  }
  // --- what is out there beyond the open end ---------------------------------------------------
  float e = d.z / max(length(d.xy), 1e-4);
  if (e < 0.16) {
    float az = atan(d.x, d.y), sd = uLand.w;
    float wa = fwidth(az) + 1e-5, we = fwidth(e) + 1e-5;
    vec3 far_ = mix(mix(lo, vec3(0.33, 0.42, 0.52), 0.5), lo * vec3(0.42, 0.3, 0.4), uDusk);
    far_ = mix(far_, uLow * 0.55, uLit);
    vec3 close_ = mix(far_ * vec3(0.62, 0.64, 0.66), uLow * 0.24 + vec3(0.004, 0.006, 0.012), max(uLit, uDusk * 0.6));
    far_ = mix(far_, lo, 0.25 + 0.6 * uHaze); close_ = mix(close_, lo, uHaze * 0.72);
    float rg = uLand.x * (0.012 + 0.115 * pow(noise(vec2(az * 3.1 + sd, sd)) * 0.7 + noise(vec2(az * 11.0 + sd, 3.0)) * 0.22 + noise(vec2(az * 41.0, sd)) * 0.08, 1.35));
    c = mix(c, far_, smoothstep(we, -we, e - rg));
    // Two rows of buildings, thickest a little right of the middle of the field.
    for (int L = 0; L < 2; L++) {
      float n = L == 0 ? 46.0 : 31.0, x = az * n + sd * 3.0 + float(L) * 17.0, id = floor(x), fx = fract(x);
      float r1 = hash(vec2(id, sd + float(L))), r2 = hash(vec2(id + 7.0, sd));
      float town = exp(-sq((az - 0.17 - 0.12 * float(L)) / 0.3)) * 0.85 + 0.15 + 0.3 * exp(-sq((az + 0.36) / 0.12));
      float hh = uLand.y * town * (0.012 + 0.088 * r1 * r1) * (L == 0 ? 1.0 : 0.72);
      float wide = 0.72 + 0.28 * r2;
      // A step near the top, and now and then a mast.
      float top = hh * (abs(fx - 0.5) < 0.22 ? 1.0 : r2 > 0.45 ? 0.86 : 1.0);
      top = max(top, r1 > 0.86 && abs(fx - 0.5) < 0.02 ? hh * 1.35 : 0.0);
      float in_ = smoothstep(we, -we, e - top) * smoothstep(wa * n, -wa * n, abs(fx - 0.5) - wide * 0.5);
      vec3 bc = mix(far_, close_, L == 0 ? 0.55 : 1.0) * (0.9 + 0.2 * r2);
      // Windows, more of them as it gets dark. They dim out rather than crawl when they are tiny.
      vec2 gw = vec2(fx * (5.0 + floor(r2 * 4.0)), e * 330.0);
      vec2 gc = floor(gw), gf = abs(fract(gw) - 0.5);
      float on_ = step(hash(gc + id * 3.1 + sd), 0.42) * step(hash(vec2(id, gc.y)), 0.85) * step(gf.x, 0.3) * step(gf.y, 0.32);
      float sharp = clamp(1.6 - we * 330.0, 0.0, 1.0);
      vec3 wc = mix(vec3(1.0, 0.78, 0.42), vec3(0.8, 0.9, 1.0), step(0.75, hash(gc + 9.0)));
      bc += wc * mix(0.11, on_, sharp) * smoothstep(0.15, 0.75, uLit + uDusk * 0.12) * (1.0 - uHaze * 0.6) * (L == 0 ? 0.55 : 0.8);
      // The red light on top of the tall ones.
      bc += vec3(1.0, 0.08, 0.05) * step(hh * 0.965, e) * step(0.7, r1) * step(abs(fx - 0.5), 0.05) * uLit * (0.4 + 0.6 * step(0.5, fract(uTime * 0.5 + r2)));
      c = mix(c, bc, in_);
    }
    float tr = uLand.z * (0.009 + 0.012 * noise(vec2(az * 34.0 + sd, 1.0)) + 0.006 * noise(vec2(az * 150.0, sd))) + 0.004;
    c = mix(c, close_ * vec3(0.8, 0.95, 0.75), smoothstep(we, -we, e - tr));
    // Seen from up high there is town between here and the horizon, going off into the haze.
    c = mix(c, mix(close_ * vec3(0.85, 0.95, 0.85), lo, 0.12 + 0.3 * smoothstep(-0.12, 0.0, e)) * (0.88 + 0.24 * noise(rd * 60.0 + vec2(0.0, 6.0 / min(e, -0.01)))), smoothstep(0.002, -0.012, e));
  }
  // Whatever is in the air is between you and all of that.
  c = mix(c, haze_, clamp(uHaze * 1.1 - 0.1, 0.0, 1.0) * mix(smoothstep(0.36, 0.0, h), 1.0, 0.55 * uHaze * uHaze));
  if (uFlash > 0.02) {
    // The bolt: one crooked line down the sky, and the cloud lit up around it.
    float az = atan(d.x, d.y) - uBolt; az = atan(sin(az), cos(az));
    float jag = (noise(vec2(h * 9.0, uBolt * 7.0)) - 0.5) * 0.34 + (noise(vec2(h * 34.0, uBolt * 3.0)) - 0.5) * 0.09;
    float off = abs(az - jag * smoothstep(0.9, 0.1, h));
    c += vec3(0.75, 0.85, 1.0) * uFlash * (exp(-off * 260.0) * 2.2 + exp(-off * 7.0) * 0.4) * smoothstep(0.75, 0.5, h);
  }
  o = vec4(c, 1.0);
}`;

/**
 * Sprites: every particle, glow, shockwave, shadow blob and speed streak. One instanced quad, one
 * premultiplied blend: `add` 1 is light, 0 is matter.
 */
export const SPRITE_VS = `${HEAD}
in vec2 aPos; in vec4 aAt; in vec4 aCol; in vec4 aKind;   // xyz+size, rgb+alpha, kind+add+stretch+angle
uniform mat4 uVP; uniform vec3 uRight; uniform vec3 uUp;
out vec2 vUv; out vec4 vCol; flat out vec2 vK;
void main() {
  vUv = aPos; vCol = aCol; vK = aKind.xy;
  float c = cos(aKind.w), s = sin(aKind.w);
  vec2 q = vec2(aPos.x, aPos.y * aKind.z) * aAt.w;
  q = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  vec3 P = aKind.x > 9.5 ? aAt.xyz + vec3(q, 0.0) : aAt.xyz + uRight * q.x + uUp * q.y;
  gl_Position = uVP * vec4(P, 1.0);
}`;

export const SPRITE_FS = `${HEAD}
in vec2 vUv; in vec4 vCol; flat in vec2 vK; out vec4 o; uniform float uTime;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  int k = int(vK.x + 0.5); float r = length(vUv); float a = 0.0;
  if (k == 0) a = pow(max(0.0, 1.0 - r), 2.0);                                   // soft glow
  else if (k == 1) a = smoothstep(1.0, 0.0, r + (noise(vUv * 3.0 + vCol.a * 9.0) - 0.5) * 0.9) * 0.8;  // smoke
  else if (k == 2) a = step(max(abs(vUv.x), abs(vUv.y)), 0.85);                  // a chip or a scrap of paper
  else if (k == 3) a = pow(max(0.0, 1.0 - abs(vUv.x)), 2.0) * smoothstep(1.0, 0.7, abs(vUv.y)); // streak
  else if (k == 4) { float c = max(0.0, 1.0 - r); a = c * c + 0.6 * max(0.0, 1.0 - abs(vUv.y) * 18.0) * c + 0.4 * max(0.0, 1.0 - abs(vUv.x) * 18.0) * c; } // a floodlight
  else if (k == 5) { float w = mix(0.95, 0.16, vUv.y * 0.5 + 0.5); a = pow(max(0.0, 1.0 - abs(vUv.x) / w), 1.6) * smoothstep(-1.0, 0.1, vUv.y) * smoothstep(1.0, 0.92, vUv.y); a *= 0.62 + 0.76 * noise(vec2(vUv.x * 5.0 + uTime * 0.2, vUv.y * 9.0 + uTime * 1.6)); } // a floodlight's beam, in wet air
  else if (k == 10) a = smoothstep(1.0, 0.15, r);                                // shadow blob
  else if (k == 11) a = smoothstep(0.7, 0.86, r) * smoothstep(1.0, 0.9, r);      // ring
  else if (k == 12) {
    // A continuous inner edge stays readable when feet cover the rotating segments.
    float an = atan(vUv.y, vUv.x);
    float arcs = step(0.28, fract(an * 0.9549 + uTime * 0.35));
    a = smoothstep(0.74, 0.81, r) * (1.0 - smoothstep(0.91, 0.99, r)) * arcs;
    a += 0.62 * (1.0 - smoothstep(0.012, 0.047, abs(r - 0.69)));
    a += 0.16 * (1.0 - smoothstep(0.0, 0.96, r));
  }
  else if (k == 13) a = pow(max(0.0, 1.0 - r), 1.5);                              // light on the turf
  a *= vCol.a;
  o = vec4(vCol.rgb * a, a * (1.0 - vK.y));
}`;

/** Rain and snow. No buffers: every drop works out where it is from its own number and the clock. */
/**
 * A glass wall and a glass roof, seen from inside: the panes, what they reflect, and whatever has landed on
 * them. aCol is (across, up, is it the roof) in yards. uOn is rain on the glass, snow lying on it, the night,
 * and how bright it is out there.
 */
export const GLASS_FS = `${HEAD}${LIGHT}
in vec3 vPos; in vec3 vNrm; in vec3 vCol; out vec4 o; uniform vec4 uOn; uniform float uTime;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  bool top = vCol.z > 0.5;
  vec2 q = vCol.xy, w = fwidth(q) + 1e-4, pane = top ? vec2(5.0, 6.5) : vec2(6.2, 5.2);
  vec3 V = normalize(uEye - vPos), N = normalize(vNrm);
  float fr = pow(1.0 - abs(dot(N, V)), 3.0);
  vec2 cell = q / pane, id = floor(cell), at = abs(fract(cell) - 0.5) * pane;
  vec2 bar = clamp((at - pane * 0.5 + 0.075) / w + 0.5, 0.0, 1.0) * min(vec2(1.0), 0.3 / w);
  float mull = max(bar.x, bar.y);
  // A pane is never quite flat to the next one, so each has its own bit of shine.
  float own = hash(id);
  vec3 c = uSky * (0.018 + 0.05 * own * own + 0.34 * fr);
  float a = 0.05 + 0.02 * own + 0.35 * fr;
  // At night it is half a mirror: the lamps, in a soft row.
  if (!top) { float row = exp(-pow(abs(q.y - 25.0) / 0.8, 2.0)); c += uSunCol * 0.2 * uOn.z * row * pow(0.5 + 0.5 * sin(q.x * 0.48), 24.0) * (0.6 + 0.8 * own); }
  vec3 lit = vec3(0.78, 0.86, 1.0) * uOn.w;
  if (uOn.x > 0.0) {
    // Rain running down it, each stream in its own time.
    float near = clamp(0.5 / max(w.x, w.y), 0.0, 1.0);
    vec2 r = top ? q * vec2(0.9, 0.5) : vec2(q.x * 2.3, q.y * 0.32 + uTime * (0.5 + 1.1 * hash(vec2(floor(q.x * 2.3), 3.0))));
    float run = smoothstep(0.62, 0.92, noise(r) * 0.7 + noise(r * vec2(2.1, 1.7) + 7.0) * 0.4);
    float beat = top ? noise(q * 1.7 + uTime * 5.0) * 0.35 : 0.0;
    float k = uOn.x * near * (run * 0.3 + beat * 0.35);
    c += lit * k * 0.55; a += k * 0.8;
  }
  if (uOn.y > 0.0) {
    // Snow on every ledge, drifted along the bottom, and in sheets on the roof.
    float ledge = (fract(cell.y) * pane.y - 0.05) / (0.08 + 0.42 * uOn.y * noise(vec2(q.x * 0.9, id.y * 7.0)));
    float s = top ? smoothstep(1.12 - uOn.y * 0.95, 1.3 - uOn.y * 0.95, noise(q * 0.11) * 0.6 + noise(q * 0.4) * 0.4 + 0.25 * (1.0 - min(at.x, at.y) / 2.5) ) * 0.9
      : max(smoothstep(1.05, 0.85, ledge) * 0.92, 0.16 * uOn.y * smoothstep(0.74, 0.9, noise(q * 2.2)));
    c = mix(c, lit * (top ? 0.6 : 0.85), s); a = mix(a, 1.0, s);
  }
  c = mix(c, (uSky * 0.55 + uSunCol * 0.03) * 0.42, mull); a = mix(a, 1.0, mull);
  a = clamp(a, 0.0, 1.0);
  o = vec4(tone(c / max(a, 0.02)) * a, a);
}`;

export const FALL_VS = `${HEAD}
in vec2 aPos; uniform mat4 uVP; uniform vec3 uEye; uniform vec3 uRight; uniform vec3 uUp; uniform vec3 uAt; uniform vec3 uBox;
uniform float uTime; uniform float uSnowy; uniform float uBlow; uniform float uDrift; uniform float uFell; uniform float uFlake; uniform float uWhite; uniform float uBig;
out vec2 vUv; out float vA;
float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  float i = float(gl_InstanceID) + 1.0;
  vec3 r = vec3(h1(i), h1(i + 0.37), h1(i + 0.71));
  float sp = uSnowy > 0.5 ? 1.5 + r.x * 1.3 : 21.0 + r.y * 6.0;
  vec3 v = vec3(-uBlow, 0.0, -sp);
  vec3 P = r * uBox + vec3(-uDrift * (uSnowy > 0.5 ? 0.75 + 0.5 * r.y : 1.0), 0.0, -sp * (uSnowy > 0.5 ? uFell : uTime));
  if (uSnowy > 0.5) P.xy += vec2(sin(uTime * (0.6 + r.y) + i), cos(uTime * (0.5 + r.z) + i * 1.7)) * 0.5;
  vec3 lo = uAt - vec3(uBox.xy * 0.5, 0.0);
  P = lo + mod(P - lo, uBox);
  float d = distance(P, uEye);
  vA = smoothstep(1.5, 4.0, d) * smoothstep(40.0, 24.0, d) * (uSnowy > 0.5 ? 0.85 : 0.5);
  // Seen through a wall of glass a hundred yards off, it has to be drawn large to be seen at all.
  if (uBig > 1.0) vA = uSnowy > 0.5 ? 0.75 : 0.3;
  vUv = aPos;
  if (uSnowy > 0.5) {
    // Powder or feathers, and a few in any fall are twice the size of the rest.
    float s = mix(0.013, 0.044, uFlake) * (0.65 + 0.7 * r.z + 0.9 * step(0.93, r.x));
    // Big ones tumble; in a whiteout they are streaks going by.
    float t = uTime * (1.0 + 2.0 * r.x) + i, sq_ = 1.0 - 0.45 * uFlake * abs(sin(t));
    vec3 side = uRight * cos(t * 0.6) + uUp * sin(t * 0.6), tall = uUp * cos(t * 0.6) - uRight * sin(t * 0.6);
    vec3 go = normalize(vec3(-uBlow * 1.8, 0.0, -sp));
    P += mix(side * aPos.x * sq_ + tall * aPos.y, uUp * aPos.x * 0.6 + go * aPos.y * 6.0, smoothstep(0.1, 0.8, uWhite)) * s * max(1.0, uBig);
  } else {
    P += uRight * aPos.x * 0.013 * (uBig > 1.0 ? uBig : 1.0 + d * 0.04) + normalize(v) * aPos.y * 0.36 * (uBig > 1.0 ? 3.0 : 1.0);
  }
  gl_Position = uVP * vec4(P, 1.0);
}`;
export const FALL_FS = `${HEAD}
in vec2 vUv; in float vA; out vec4 o; uniform vec3 uTint; uniform float uSnowy;
void main() {
  float a = uSnowy > 0.5 ? smoothstep(1.0, 0.35, length(vUv)) : (1.0 - abs(vUv.x)) * smoothstep(1.0, 0.2, abs(vUv.y));
  a *= vA;
  o = vec4(uTint * a, a);
}`;

/** The ball: leather, laces and two white stripes, all from the rest position. */
export const BALL_FS = `${HEAD}${LIGHT}
in vec3 vPos; in vec3 vNrm; in vec3 vCol; out vec4 o; uniform float uAlpha; uniform float uGloss;
void main() {
  vec3 R = vCol; vec3 N = normalize(vNrm); vec3 V = normalize(uEye - vPos);
  float w = fwidth(R.y) + 1e-4;
  vec3 c = vec3(0.59, 0.245, 0.102);
  float peb = fract(sin(dot(floor(R * 70.0), vec3(12.9, 78.2, 37.7))) * 43758.5);
  c *= 0.9 + 0.2 * peb;
  c = mix(c, vec3(0.93), smoothstep(w, -w, abs(abs(R.y) - 0.3) - 0.032));
  if (R.z > 0.0) {
    float spine = max(abs(R.x) - 0.014, abs(R.y) - 0.17);
    float bars = max(abs(R.x) - 0.05, abs(fract(R.y / 0.05) - 0.5) * 0.05 - 0.011) ;
    bars = max(bars, abs(R.y) - 0.155);
    c = mix(c, vec3(0.95), smoothstep(w, -w, min(spine, bars)));
  }
  c = lin(c);
  float sh = shade(vPos, N);
  vec3 L = c * (uSunCol * max(0.0, dot(N, uSun) * 0.85 + 0.15) * sh + uFillCol * max(0.0, dot(N, uFill)) + mix(uGround, uSky, N.z * 0.5 + 0.5) * 1.25);
  L += uSunCol * pow(max(0.0, dot(N, normalize(uSun + V))), 30.0) * 0.25;
  o = vec4(tone(fogged(L, vPos)), 1.0) * uAlpha;
}`;

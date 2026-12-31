import {
  Color,
  DepthTexture,
  HalfFloatType,
  LessEqualCompare,
  LinearFilter,
  Mesh,
  NearestFilter,
  NoBlending,
  OrthographicCamera,
  ShaderMaterial,
  UnsignedIntType,
  Vector2,
  Vector3,
  Vector4,
  Matrix4,
  WebGLRenderTarget,
  type Object3D,
  type Scene,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { mix, palette, rosePine as rp } from '../palette';

/**
 * How the world is lit. One soft, cool key light casts shadows; the sky fills from above; each
 * island has a handful of lamps; a faint back light picks out edges. Everything is computed in
 * linear light and tone mapped at the very end (postfx.ts).
 *
 * The islands only move by bobbing, and shadows are looked up at the un-bobbed position, so the
 * shadow map and the ground map (contact shade, surface heights) are drawn once at start-up.
 */

/** Most islands the float field supports (one vec4 uniform each). */
export const MAX_ISLANDS = 6;
/** Puddles across the whole world. */
export const MAX_PUDDLES = 12;
/** Straight pieces of stream across the whole world. */
export const MAX_STREAMS = 32;
/** Lamps per island. */
export const LAMPS = 6;

/** Palette hex to linear light. */
export function lin(hex: string, k = 1): Color {
  const c = new Color(hex);
  return c.setRGB(Math.pow(c.r, 2.2) * k, Math.pow(c.g, 2.2) * k, Math.pow(c.b, 2.2) * k);
}

const vec4s = (n: number) => Array.from({ length: n }, () => new Vector4());

/** Uniforms shared by every world material. */
export const world = {
  uTime: { value: 0 },
  uFlash: { value: 0 },
  /** Where the lightning is: x across the screen (0 to 1). */
  uFlashX: { value: 0.5 },
  uFlashColor: { value: lin(palette.flash) },
  /** Per island: center x, center z, radius, current float offset. Radius 0 = unused slot. */
  uIslands: { value: vec4s(MAX_ISLANDS) },
  uTops: { value: new Array<number>(MAX_ISLANDS).fill(-1000) },
  /** What things fade toward with distance. */
  uHaze: { value: lin(rp.overlay) },
  uKeyDir: { value: new Vector3(-0.42, 0.78, 0.5).normalize() },
  uKey: { value: new Color() },
  uSky: { value: new Color() },
  uGround: { value: new Color() },
  uRim: { value: new Color() },
  uShadow: { value: null as Texture | null },
  uShadowMat: { value: new Matrix4() },
  /** r: surface height, g: tight contact shade, b: wide contact shade, a: distance inside water. */
  uGroundMap: { value: null as Texture | null },
  uGroundRect: { value: new Vector4() },
  /** Lamps: xyz + reach, and linear color. */
  uLampPos: { value: vec4s(MAX_ISLANDS * LAMPS) },
  uLampColor: { value: Array.from({ length: MAX_ISLANDS * LAMPS }, () => new Color(0, 0, 0)) },
  /** The painted sky, so rock can dissolve into it. */
  uSkyTex: { value: null as Texture | null },
  uRes: { value: new Vector2(1, 1) },
  /** World units per device pixel. */
  uPx: { value: 0.05 },
  /** 0 dry to 1 soaked. */
  uWet: { value: 1 },
  /** How hard it is raining, 0 to 1. */
  uRain: { value: 1 },
  /** Puddles: center x, center z, radius. */
  uPuddles: { value: vec4s(MAX_PUDDLES) },
  /** Streams: each piece's ends (x, z, x, z), then its half-width and distance from the source. */
  uStreams: { value: vec4s(MAX_STREAMS) },
  uStreamInfo: { value: Array.from({ length: MAX_STREAMS }, () => new Vector2()) },
};

/** Sets the key, fill and haze colors for the weather. */
export function setMood(clear: boolean) {
  const set = (u: { value: Color }, hex: string, k: number) => u.value.copy(lin(hex, k));
  if (clear) {
    set(world.uKey, mix(rp.rose, rp.gold, 0.35), 1.95);
    set(world.uSky, mix(rp.iris, rp.pine, 0.1), 0.62);
    set(world.uGround, rp.iris, 0.34);
    set(world.uRim, rp.gold, 0.55);
    set(world.uHaze, mix(rp.overlay, rp.iris, 0.2), 1);
  } else {
    set(world.uKey, mix(rp.text, rp.foam, 0.22), 1.75);
    set(world.uSky, mix(rp.iris, rp.pine, 0.18), 0.5);
    set(world.uGround, mix(rp.iris, rp.pine, 0.4), 0.3);
    set(world.uRim, mix(rp.foam, rp.text, 0.3), 0.5);
    set(world.uHaze, mix(rp.overlay, rp.iris, 0.08), 1);
  }
}

/**
 * The islands' float. Anything at a world (x, z) moves with the island it sits on, and points
 * between islands (the bridges) blend between them by inverse squared distance, so the planks
 * stay attached at both ends. GLSL and CPU versions must match.
 */
export const BOB_GLSL = /* glsl */ `
uniform vec4 uIslands[${MAX_ISLANDS}];
float islandBob(vec2 p) {
  float ws = 0.0;
  float acc = 0.0;
  for (int i = 0; i < ${MAX_ISLANDS}; i++) {
    vec4 d = uIslands[i];
    if (d.z <= 0.0) continue;
    float dist = max(length(p - d.xy) - d.z * 0.5, 0.0);
    float w = 1.0 / (dist * dist + 0.01);
    ws += w;
    acc += w * d.w;
  }
  return ws > 0.0 ? acc / ws : 0.0;
}
int nearestIsland(vec2 p) {
  int best = 0;
  float bd = 1e9;
  for (int i = 0; i < ${MAX_ISLANDS}; i++) {
    if (uIslands[i].z <= 0.0) continue;
    float d = length(p - uIslands[i].xy) - uIslands[i].z;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
`;

/** CPU twin of `islandBob`, for things placed on the CPU (glow sprites, labels, picking). */
export function islandBobAt(x: number, z: number): number {
  let ws = 0;
  let acc = 0;
  for (const d of world.uIslands.value) {
    if (d.z <= 0) continue;
    const dist = Math.max(Math.hypot(x - d.x, z - d.y) - d.z * 0.5, 0);
    const w = 1 / (dist * dist + 0.01);
    ws += w;
    acc += w * d.w;
  }
  return ws > 0 ? acc / ws : 0;
}

export const NOISE_GLSL = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + 1.0), f.x), f.y);
}
`;

const VERT = /* glsl */ `
${BOB_GLSL}
varying vec3 vPos;
varying vec3 vNormal;
varying vec3 vAlbedo;
flat varying int vIsland;
#ifdef TERRAIN
attribute float aFade;
varying float vFade;
#endif
#ifdef BOX
varying vec3 vLocal;
flat varying vec3 vSize;
flat varying vec3 vAx;
flat varying vec3 vAy;
flat varying vec3 vAz;
#endif
uniform vec3 uColor;
#ifdef SWAY
uniform float uTime;
uniform float uTops[${MAX_ISLANDS}];
#endif
vec3 toLinear(vec3 c) { return pow(c, vec3(2.2)); }
void main() {
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
  m = m * instanceMatrix;
  #endif
  vec4 wp = m * vec4(position, 1.0);
  vec3 s2 = vec3(dot(m[0].xyz, m[0].xyz), dot(m[1].xyz, m[1].xyz), dot(m[2].xyz, m[2].xyz));
  vNormal = normalize(mat3(m) * (normal / s2));
  vPos = wp.xyz;
  vIsland = nearestIsland(wp.xz);
  vec3 c = uColor;
  #ifdef USE_COLOR
  c *= color;
  #endif
  #ifdef USE_INSTANCING_COLOR
  c *= instanceColor.rgb;
  #endif
  vAlbedo = toLinear(c);
  #ifdef TERRAIN
  vFade = aFade;
  #endif
  #ifdef BOX
  vLocal = position;
  vSize = sqrt(s2);
  vAx = m[0].xyz / vSize.x;
  vAy = m[1].xyz / vSize.y;
  vAz = m[2].xyz / vSize.z;
  #endif
  #ifdef SWAY
  // Gusts roll across the islands; tips move, roots don't.
  float gust = 0.55 + 0.45 * sin(uTime * 0.5 + wp.x * 0.12 - wp.z * 0.1);
  float w = sin(uTime * 1.9 + wp.x * 0.9 + wp.z * 0.6) + 0.4 * sin(uTime * 4.3 + wp.x * 2.3);
  #if SWAY == 1
  float give = position.y * 0.09;
  vPos.y = wp.y - position.y * 0.2; // shade a blade like the ground under it
  #else
  float give = clamp((wp.y - uTops[vIsland]) / 6.0, 0.0, 1.0) * 0.1;
  #endif
  wp.xz += vec2(-1.0, 0.55) * (w * gust - 0.5 * gust) * give;
  #endif
  wp.y += islandBob(wp.xz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const LIGHT_PARS = /* glsl */ `
uniform float uTime;
uniform float uFlash;
uniform float uFlashX;
uniform vec3 uFlashColor;
uniform vec3 uHaze;
uniform vec3 uKeyDir;
uniform vec3 uKey;
uniform vec3 uSky;
uniform vec3 uGround;
uniform vec3 uRim;
uniform highp sampler2DShadow uShadow;
uniform mat4 uShadowMat;
uniform sampler2D uGroundMap;
uniform vec4 uGroundRect;
uniform float uTops[${MAX_ISLANDS}];
uniform vec4 uLampPos[${MAX_ISLANDS * LAMPS}];
uniform vec3 uLampColor[${MAX_ISLANDS * LAMPS}];
uniform sampler2D uSkyTex;
uniform vec2 uRes;
uniform float uPx;
uniform float uWet;
uniform vec4 uIslands[${MAX_ISLANDS}];
const vec3 VIEW = vec3(0.57735);

float keyShadow(vec3 p, vec3 n) {
  vec3 q = (uShadowMat * vec4(p + n * 0.07, 1.0)).xyz;
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return 1.0;
  // A soft kernel about a quarter of a world unit wide.
  float r = uGroundRect.w * SOFT;
  float s = 0.0;
  for (int i = 0; i < TAPS; i++) {
    float f = (float(i) + 0.5) / float(TAPS);
    float a = float(i) * 2.39996;
    s += texture(uShadow, vec3(q.xy + vec2(cos(a), sin(a)) * sqrt(f) * r, q.z - 0.0006));
  }
  return s / float(TAPS);
}

/** Contact shade: how boxed in a point is, from the ground map. h is height above the island top. */
float contact(vec3 p, vec3 n, float h) {
  vec4 g = texture2D(uGroundMap, (p.xz + n.xz * 0.16 - uGroundRect.xy) * uGroundRect.z);
  float ground = 1.0 - smoothstep(0.05, 0.14, abs(h));
  float low = h < -0.06 ? 0.0 : exp(-max(h, 0.0) * 2.4);
  float flatShade = ground * (0.5 * g.g + 0.36 * g.b) + (1.0 - ground) * 0.12 * low;
  float wallShade = low * (0.38 + 0.25 * g.b);
  return 1.0 - clamp(mix(wallShade, flatShade, max(n.y, 0.0)), 0.0, 0.85);
}

/**
 * How much of the key light the clouds let through: broad, slow shade over the world, and a soft
 * pool on the middle of each island, so the eye lands on the props and the rims fall away.
 */
float opening(vec3 p, int isl) {
  vec4 i = uIslands[isl];
  float r = length(p.xz - i.xy) / max(i.z, 0.1);
  float drift = vnoise(p.xz * 0.11 + vec2(uTime * 0.035, uTime * 0.02));
  return mix(1.16, 0.7, smoothstep(0.3, 1.05, r)) * mix(0.74, 1.12, smoothstep(0.25, 0.7, drift));
}

/** All light arriving at a surface point, before its own color. */
vec3 lightAt(vec3 p, vec3 n, vec3 m, float gloss, int isl, float ao, out vec3 spec) {
  float up = n.y * 0.5 + 0.5;
  float key = max(dot(n, uKeyDir), 0.0);
  vec3 l = mix(uGround, uSky, up) * ao;
  spec = uSky * 0.12;
  vec3 warm = vec3(0.0), shine = vec3(0.0);
  float pool = 0.0;
  for (int i = 0; i < LAMP_COUNT; i++) {
    vec4 lp = uLampPos[isl * ${LAMPS} + i];
    if (lp.w <= 0.0) continue;
    vec3 d = lp.xyz - p;
    float q = dot(d, d) / (lp.w * lp.w);
    if (q >= 1.0) continue;
    float fall = (1.0 - q) * (1.0 - q) / (1.0 + 1.5 * q);
    float ndl = clamp(dot(n, normalize(d)) * 0.7 + 0.3, 0.0, 1.0) * (0.6 + 0.4 * n.y);
    vec3 lc = uLampColor[isl * ${LAMPS} + i] * fall;
    warm += lc * ndl * mix(ao, 1.0, 0.4) * 1.1;
    pool += max(lc.r, max(lc.g, lc.b)) * ndl;
    // Wet ground scatters some of the lamp in the lamp's own color, so pools are gold, not green.
    // The shine uses the smooth normal except on water: rough wet turf blurs it to one soft shape.
    float still = smoothstep(60.0, 150.0, gloss);
    vec3 tint = lc / max(max(lc.r, max(lc.g, lc.b)), 1e-4); // deepens the lamp's hue
    vec3 half_ = normalize(normalize(d) + VIEW);
    shine += lc * tint * mix(vec3(1.0), tint, 0.6) * (0.56 * ndl * ao * (1.0 - still) + pow(max(dot(normalize(mix(n, m, max(still, 0.12))), half_), 0.0), mix(9.0, 96.0, still)) * mix(0.3, 1.5, still));
  }
  // The eye adapts to a lamp: near one, the cool key falls back, so the pool keeps its own color
  // instead of mixing to grey, and shadows crossing it stay soft. Lamps level off on pale walls.
  float near = pool / (1.0 + pool);
  float level = 1.0 / (1.0 + 0.45 * max(pool - 0.35, 0.0));
  if (key > 0.0) {
    float s = keyShadow(p, n) * opening(p, isl) * (1.0 - 0.85 * near);
    l += uKey * key * s * mix(ao, 1.0, 0.5);
    spec += uKey * s * pow(max(dot(m, normalize(uKeyDir + VIEW)), 0.0), gloss) * 0.55;
  }
  l += warm * level;
  spec += shine * level;
  // Back light: only surfaces tipped away from the viewer catch it, so it draws edges.
  l += uRim * max(dot(n, normalize(vec3(-0.75, 0.25, -0.6))), 0.0);
  // Lightning comes from the side the bolt is on, and reaches the faces the key light misses.
  if (uFlash > 0.001) {
    vec3 fd = normalize(vec3(mix(-0.3, 1.0, uFlashX), 0.75, mix(1.0, -0.3, uFlashX)));
    l += uFlashColor * uFlash * (0.35 + 1.9 * max(dot(n, fd), 0.0)) * mix(ao, 1.0, 0.3);
  }
  return l;
}

/** Air between the viewer and a point: farther islands and anything below the grass turn to haze. */
vec3 air(vec3 c, vec3 p, float h) {
  float far = smoothstep(12.0, -60.0, dot(p, VIEW)) * 0.42;
  float low = smoothstep(-1.0, -7.0, h) * 0.5;
  return mix(c, uHaze * (1.0 + uFlash * 2.0), max(far, low));
}
`;

const FRAG = /* glsl */ `
precision highp int;
${NOISE_GLSL}
${LIGHT_PARS}
varying vec3 vPos;
varying vec3 vNormal;
varying vec3 vAlbedo;
flat varying int vIsland;
uniform float uGlow;
#ifdef TERRAIN
varying float vFade;
uniform vec4 uStreams[${MAX_STREAMS}];
uniform vec2 uStreamInfo[${MAX_STREAMS}];
/** World units inside the water's edge (negative on land), from the baked shoreline map. */
float shore(vec2 p) { return texture2D(uGroundMap, (p - uGroundRect.xy) * uGroundRect.z).a; }
/** Moving water: how strongly a stream runs here, and its broken white threads. */
vec2 current(vec2 p) {
  float best = 0.12;
  vec2 at = vec2(0.0);
  float on = 0.0;
  for (int i = 0; i < ${MAX_STREAMS}; i++) {
    float w = uStreamInfo[i].x;
    if (w <= 0.0) break;
    vec2 a = uStreams[i].xy, ab = uStreams[i].zw - a, ap = p - a;
    float len = length(ab);
    float k = clamp(dot(ap, ab) / (len * len), 0.0, 1.0);
    float d = length(ap - ab * k) - w;
    if (d < best) {
      best = d;
      at = vec2((ap.x * ab.y - ap.y * ab.x) / len, uStreamInfo[i].y + k * len);
      on = 1.0;
    }
  }
  if (on < 0.5) return vec2(0.0);
  float wander = vnoise(at.yx * vec2(0.9, 2.0)) - 0.5;
  // Thin bright lines drawn out along the current, coming and going, thicker where it hugs a bank.
  float a = vnoise(vec2((at.x + wander * 0.3) * 6.0, at.y * 0.9 - uTime * 1.3));
  float b = vnoise(vec2(at.x * 3.0 + 9.0, at.y * 0.8 - uTime * 1.0));
  float line = 0.75 * smoothstep(0.5, 1.0, 1.0 - abs(a * 2.0 - 1.0)) * smoothstep(0.4, 0.68, b);
  float begun = smoothstep(0.5, 1.8, at.y); // still water where it leaves the pond
  return vec2(smoothstep(0.12, -0.12, best) * begun, line);
}
#endif
#ifdef BOX
varying vec3 vLocal;
flat varying vec3 vSize;
flat varying vec3 vAx;
flat varying vec3 vAy;
flat varying vec3 vAz;
/** Rounds the edges of a box in shading only: near an edge the normal leans over it. */
vec3 bevel(vec3 n) {
  vec3 w = min(vSize * 0.2, vec3(0.055));
  vec3 d = (0.5 - abs(vLocal)) * vSize;
  vec3 e = (1.0 - smoothstep(vec3(0.0), w, d)) * clamp(w / uPx - 0.5, 0.0, 1.0) * step(0.09, vSize);
  vec3 s = sign(vLocal);
  return normalize(n + (vAx * s.x * e.x + vAy * s.y * e.y + vAz * s.z * e.z) * 0.55);
}
#endif
void main() {
  vec3 n = normalize(vNormal);
  #ifdef BOX
  n = bevel(n);
  #endif
  float h = vPos.y - uTops[vIsland];
  #ifdef TERRAIN
  // The level lawn is one surface: thin, slightly tilted triangles in it would catch the light as slivers.
  n = normalize(mix(n, vec3(0.0, 1.0, 0.0), (1.0 - smoothstep(0.12, 0.3, abs(h))) * step(0.6, n.y)));
  #endif
  vec3 albedo = vAlbedo;
  float ao = contact(vPos, n, h);
  float up = smoothstep(0.35, 0.75, n.y);

  // Weathering: broad blotches everywhere, rain streaks down the walls.
  vec2 wall = vec2(vPos.x - vPos.z, vPos.y);
  float broad = vnoise(mix(wall * vec2(1.3, 1.1), vPos.xz * 0.55, up));
  float fine = vnoise(mix(wall * vec2(7.0, 0.8), vPos.xz * 3.1, up) + 17.0);
  albedo *= 0.94 + 0.2 * broad + 0.1 * (fine - 0.5);

  // Wet sheen: patchy on level ground, thinner on walls.
  float wet = uWet * mix(0.35, 0.62 + 0.3 * smoothstep(0.3, 0.8, broad), up);
  albedo *= 1.0 - 0.1 * wet;
  vec3 m = normalize(n + (vec3(vnoise(vPos.xz * 5.0 + vPos.y * 3.0), 0.5, vnoise(vPos.zx * 5.0 + 31.0 - vPos.y * 3.0)) - 0.5) * 0.3);
  float gloss = 34.0;
  // Alpha is how matte the surface is; the reflection pass reads it (postfx.ts).
  float reflective = up * wet * REFLECT;
  #ifdef SWAY
  reflective = 0.0;
  wet *= 0.4;
  #endif

  #ifdef TERRAIN
  float lawn = up * step(-0.9, h);
  // Rain lies on the turf in a broken film. It is too rough to mirror, but lamps streak in it.
  float film = smoothstep(0.42, 0.72, vnoise(vPos.xz * 0.75 + 3.0) * 0.7 + vnoise(vPos.xz * 2.6) * 0.3);
  reflective = mix(reflective, uWet * (0.1 + 0.22 * film), lawn);
  // Grass: soft drifts of lighter growth. Rock: faint level strata.
  albedo = mix(albedo * (0.84 + 0.3 * vnoise(vec2(vPos.y * 3.2 + broad, 4.0))), albedo * mix(vec3(0.9, 0.96, 1.02), vec3(1.14, 1.1, 0.98), vnoise(vPos.xz * 0.32 + 5.0)), lawn);
  albedo *= 1.0 + (vnoise(vPos.xz * vec2(9.0, 9.0)) - 0.5) * 0.12 * lawn;
  albedo *= 0.604; // soaked ground is darker than its dry color
  float pd = -2.0;
  vec2 run = vec2(0.0);
  float puddle = 0.0;
  if (lawn > 0.02 && h < 0.2) { // streams run on down the lip, under the head of the fall
    pd = shore(vPos.xz);
    // Rain stands in the dips of the lawn: clear, flat and shallow, with the turf showing through.
    float dip = vnoise(vPos.xz * 0.44 + 9.0) * 0.86 + vnoise(vPos.xz * 1.5 + 4.0) * 0.14 + 1.2 * (uWet - 1.0); // they dry up when it clears
    float stand = smoothstep(0.75, 0.785, dip) * smoothstep(-0.45, -0.7, pd) * smoothstep(-0.12, -0.04, h) * smoothstep(0.35, 0.2, texture2D(uGroundMap, (vPos.xz - uGroundRect.xy) * uGroundRect.z).g);
    float shelf = smoothstep(0.6, 0.76, dip) * (1.0 - stand);
    albedo *= 1.0 - 0.42 * shelf;
    albedo = mix(albedo, albedo * 0.45 + vec3(0.004, 0.02, 0.03), stand);
    albedo += vec3(0.022, 0.04, 0.045) * stand * smoothstep(0.81, 0.775, dip); // the skin of the water at its edge
    m = normalize(mix(m, vec3(0.0, 1.0, 0.0), stand));
    gloss = mix(gloss, 130.0, stand);
    reflective = max(reflective, stand * 0.68);
    if (pd > -0.7) {
      vec2 e = vec2(0.12, 0.0);
      vec2 inward = vec2(shore(vPos.xz + e.xy) - shore(vPos.xz - e.xy), shore(vPos.xz + e.yx) - shore(vPos.xz - e.yx)) / 0.24;
      pd += (vnoise(vPos.xz * 1.7) - 0.5) * 0.2 + (vnoise(vPos.xz * 6.0) - 0.5) * 0.07;
      puddle = smoothstep(-0.01, 0.035, pd);
      // The bank: turf breaks into bare wet earth that dips toward the water, so one side faces
      // the light and the other turns from it.
      float reach = 0.1 + 0.42 * smoothstep(0.25, 0.8, vnoise(vPos.xz * 0.9 + 21.0)); // turf overhangs in places, and slumps in others
      float bank = smoothstep(-reach, -reach * 0.4, pd) * (1.0 - puddle);
      float grit = vnoise(vPos.xz * 14.0);
      albedo = mix(albedo, vec3(0.075, 0.058, 0.084) * (0.7 + 0.7 * grit), bank * 0.85);
      albedo *= 1.0 - 0.5 * smoothstep(-0.12, 0.0, pd) * (1.0 - puddle);
      n = normalize(n + vec3(inward.x, 0.0, inward.y) * bank * 0.75);
      // Shallows show the bed; the middle is deep. The bank nearest the light throws shade on the water.
      float depth = smoothstep(0.02, 0.5, pd);
      float shaded = smoothstep(0.2, 0.0, pd) * clamp(dot(inward, -normalize(uKeyDir.xz)) * 0.9 + 0.35, 0.0, 1.0);
      vec3 water = mix(vec3(0.06, 0.2, 0.215) * (0.75 + 0.5 * grit), vec3(0.008, 0.045, 0.07), depth);
      water *= 1.0 - 0.6 * shaded;
      if (puddle > 0.0) run = current(vPos.xz);
      water = mix(water, vec3(0.05, 0.2, 0.24), run.x * 0.45);
      water += vec3(0.32, 0.47, 0.52) * run.x * run.y * 0.8;
      // A bright thread where the water laps the earth.
      water += vec3(0.09, 0.16, 0.18) * smoothstep(0.06, 0.02, pd) * (0.4 + 0.6 * vnoise(vPos.xz * 4.0 + uTime * 0.25));
      albedo = mix(albedo, water, puddle);
      m = normalize(mix(m, vec3(0.0, 1.0, 0.0), puddle));
      gloss = mix(gloss, 160.0, puddle);
      reflective = max(reflective, puddle * mix(0.56, 0.84, depth) * (1.0 - 0.35 * run.x * (0.4 + run.y)));
    }
  }
  #endif

  vec3 spec;
  vec3 col = albedo * lightAt(vPos, n, m, gloss, vIsland, ao, spec);
  // Sloped facets would flash as whole plates, so the strong sheen is kept for level ground.
  col += spec * wet * mix(0.14, 0.42, smoothstep(0.93, 0.995, n.y)) * mix(ao, 1.0, 0.3);
  col += albedo * uGlow;
  #ifdef TERRAIN
  // Cloud light caught by the rock, strongest under the lip: this is what cuts each island out of the sky.
  col += albedo * vec3(0.62, 0.74, 1.0) * (1.0 - lawn) * (0.12 + 1.15 * exp(min(h, 0.0) * 0.9));
  col *= 1.0 + 0.16 * lawn;
  #endif
  col = air(col, vPos, h);
  #ifdef TERRAIN
  // The undersides dissolve into the sky that is really behind them.
  col = mix(col, texture2D(uSkyTex, gl_FragCoord.xy / uRes).rgb, vFade);
  #endif
  gl_FragColor = vec4(col, 1.0 - clamp(reflective, 0.0, 1.0));
}`;

export interface LitOptions {
  /** Single color for meshes without vertex or instance colors. */
  color?: string;
  vertexColors?: boolean;
  /** Cube geometry: soften the edges. */
  box?: boolean;
  terrain?: boolean;
  /** Moves in the wind: a blade of grass, or the crown of a tree. */
  sway?: 'grass' | 'leaves';
  /** Light the surface gives off by itself, as a multiple of its color. */
  glow?: number;
}

let phone = false;
/** Phones take fewer shadow samples and lamps. Call before any material is made. */
export function setLightingTier(isPhone: boolean) {
  phone = isPhone;
}

/** The world's one surface material. */
export function litMaterial(o: LitOptions = {}): ShaderMaterial {
  const defines: Record<string, string> = {
    TAPS: phone ? '5' : '12',
    SOFT: '1.0',
    REFLECT: '0.38',
    LAMP_COUNT: phone ? '4' : String(LAMPS),
  };
  if (o.box) defines.BOX = '';
  if (o.terrain) defines.TERRAIN = '';
  if (o.sway) defines.SWAY = o.sway === 'grass' ? '1' : '2';
  return new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    defines,
    uniforms: { ...world, uColor: { value: new Color(o.color ?? '#ffffff') }, uGlow: { value: o.glow ?? 0 } },
    vertexColors: !!o.vertexColors,
    // Alpha in the scene buffer means "not reflective"; opaque surfaces write it directly.
    blending: NoBlending,
  });
}

const EMISSIVE_FRAG = /* glsl */ `
varying vec3 vAlbedo;
varying vec3 vPos;
uniform float uGlow;
void main() { gl_FragColor = vec4(vAlbedo * uGlow, 1.0); }`;

/** Lit windows, lamps and screens: brighter than white so they bloom. */
export function emissiveMaterial(gain = 2.4): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: EMISSIVE_FRAG,
    uniforms: { ...world, uColor: { value: new Color('#ffffff') }, uGlow: { value: gain } },
    blending: NoBlending,
  });
}

// ---------- Maps baked once ----------

const heightMaterial = new ShaderMaterial({
  vertexShader: /* glsl */ `
varying float vY;
void main() {
  vec4 wp = vec4(position, 1.0);
  #ifdef USE_INSTANCING
  wp = instanceMatrix * wp;
  #endif
  wp = modelMatrix * wp;
  vY = wp.y;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`,
  fragmentShader: 'varying float vY; void main() { gl_FragColor = vec4(vY, 0.0, 0.0, 1.0); }',
  blending: NoBlending,
});

const COMBINE = /* glsl */ `
uniform sampler2D tAll;
uniform sampler2D tProps;
uniform vec4 uRect;
uniform vec4 uIslands[${MAX_ISLANDS}];
uniform float uTops[${MAX_ISLANDS}];
uniform vec4 uPuddles[${MAX_PUDDLES}];
uniform vec4 uStreams[${MAX_STREAMS}];
uniform vec2 uStreamInfo[${MAX_STREAMS}];
varying vec2 vUv;
/** The raw maps have +z down the image; this one has +z up. */
float heightAt(sampler2D t, vec2 uv) { return texture2D(t, vec2(uv.x, 1.0 - uv.y)).r; }
void main() {
  vec2 p = uRect.xy + vUv / uRect.z;
  float top = -1000.0, bd = 1e9;
  for (int i = 0; i < ${MAX_ISLANDS}; i++) {
    if (uIslands[i].z <= 0.0) continue;
    float d = length(p - uIslands[i].xy) - uIslands[i].z;
    if (d < bd) { bd = d; top = uTops[i]; }
  }
  float tight = 0.0, wide = 0.0;
  for (int i = 0; i < 48; i++) {
    float r = sqrt((float(i) + 0.5) / 48.0), a = float(i) * 2.39996;
    vec2 o = vec2(cos(a), sin(a)) * r * uRect.z;
    tight += smoothstep(0.06, 0.4, heightAt(tProps, vUv + o * 0.22) - top);
    wide += smoothstep(0.1, 0.9, heightAt(tProps, vUv + o) - top);
  }
  // How far inside the nearest water's edge this is. Ponds and streams melt into each other.
  float pond = -2.0, brook = -2.0;
  for (int i = 0; i < ${MAX_PUDDLES}; i++) {
    if (uPuddles[i].z > 0.0) pond = max(pond, uPuddles[i].z - length((p - uPuddles[i].xy) * vec2(0.85, 1.1)));
  }
  for (int i = 0; i < ${MAX_STREAMS}; i++) {
    if (uStreamInfo[i].x <= 0.0) continue;
    vec2 a = uStreams[i].xy, ab = uStreams[i].zw - a;
    brook = max(brook, uStreamInfo[i].x - length(p - a - ab * clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0)));
  }
  float k = clamp(0.5 + 0.5 * (brook - pond) / 0.3, 0.0, 1.0);
  float water = mix(pond, brook, k) + 0.3 * k * (1.0 - k);
  gl_FragColor = vec4(heightAt(tAll, vUv), tight / 48.0, wide / 48.0, water);
}`;

/**
 * Draws the shadow map and the ground map. Call once, with only the static world in the scene.
 * `terrain` is left out of the contact shade so the lawns don't darken themselves.
 */
export function bakeLighting(renderer: WebGLRenderer, scene: Scene, terrain: Object3D, isPhone: boolean) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const i of world.uIslands.value) {
    if (i.z <= 0) continue;
    x0 = Math.min(x0, i.x - i.z - 3); x1 = Math.max(x1, i.x + i.z + 3);
    z0 = Math.min(z0, i.y - i.z - 3); z1 = Math.max(z1, i.y + i.z + 3);
  }
  const span = Math.max(x1 - x0, z1 - z0);
  const previousTarget = renderer.getRenderTarget();
  scene.overrideMaterial = heightMaterial;

  // Ground map: straight down, +x to the right and +z toward the bottom of the image.
  const half = span / 2;
  const down = new OrthographicCamera(-half, half, half, -half, 0, 120);
  down.position.set(x0 + half, 60, z0 + half);
  down.up.set(0, 0, -1);
  down.lookAt(x0 + half, 0, z0 + half);
  const size = isPhone ? 768 : 1024;
  const raw = () => new WebGLRenderTarget(size, size, { type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter });
  const all = raw(), props = raw();
  renderer.setClearColor(new Color(-1000, 0, 0), 1);
  renderer.setRenderTarget(all);
  renderer.clear();
  renderer.render(scene, down);
  terrain.visible = false;
  renderer.setRenderTarget(props);
  renderer.clear();
  renderer.render(scene, down);
  terrain.visible = true;

  world.uGroundRect.value.set(x0, z0, 1 / span, 0);
  const ground = new WebGLRenderTarget(size, size, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  const quad = new FullScreenQuad(new ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: COMBINE,
    uniforms: { tAll: { value: all.texture }, tProps: { value: props.texture }, uRect: world.uGroundRect, uIslands: world.uIslands, uTops: world.uTops, uPuddles: world.uPuddles, uStreams: world.uStreams, uStreamInfo: world.uStreamInfo },
    blending: NoBlending,
    depthTest: false,
  }));
  renderer.setRenderTarget(ground);
  quad.render(renderer);
  world.uGroundMap.value = ground.texture;

  // Shadow map: from the key light, fitted to the islands.
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const sun = new OrthographicCamera(-1, 1, 1, -1, 1, 220);
  sun.position.set(cx, 0, cz).addScaledVector(world.uKeyDir.value, 110);
  sun.lookAt(cx, 0, cz);
  sun.updateMatrixWorld();
  const b = { l: Infinity, r: -Infinity, b: Infinity, t: -Infinity };
  const v = new Vector3();
  world.uIslands.value.forEach((i, k) => {
    if (i.z <= 0) return;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [-3, 9]) {
      v.set(i.x + sx * i.z, world.uTops.value[k] + y, i.y + sz * i.z).applyMatrix4(sun.matrixWorldInverse);
      b.l = Math.min(b.l, v.x); b.r = Math.max(b.r, v.x); b.b = Math.min(b.b, v.y); b.t = Math.max(b.t, v.y);
    }
  });
  sun.left = b.l; sun.right = b.r; sun.bottom = b.b; sun.top = b.t;
  sun.updateProjectionMatrix();
  const res = isPhone ? 2048 : 4096;
  const shadow = new WebGLRenderTarget(res, res, { minFilter: NearestFilter, magFilter: NearestFilter });
  shadow.depthTexture = new DepthTexture(res, res, UnsignedIntType);
  shadow.depthTexture.compareFunction = LessEqualCompare;
  shadow.depthTexture.minFilter = shadow.depthTexture.magFilter = LinearFilter;
  renderer.setRenderTarget(shadow);
  renderer.clear();
  renderer.render(scene, sun);
  world.uShadow.value = shadow.depthTexture;
  world.uShadowMat.value
    .makeTranslation(0.5, 0.5, 0.5)
    .multiply(new Matrix4().makeScale(0.5, 0.5, 0.5))
    .multiply(sun.projectionMatrix)
    .multiply(sun.matrixWorldInverse);
  // w: the shadow kernel's radius in shadow-map units.
  world.uGroundRect.value.w = 0.17 / (b.r - b.l);

  scene.overrideMaterial = null;
  renderer.setRenderTarget(previousTarget);
  renderer.setClearColor(0x000000, 1);
  for (const t of [all, props]) t.dispose();
  (quad.material as ShaderMaterial).dispose();
  quad.dispose();
}

export const isMesh = (o: Object3D): o is Mesh => (o as Mesh).isMesh === true;

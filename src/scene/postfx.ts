import {
  AdditiveBlending,
  DepthTexture,
  HalfFloatType,
  Matrix4,
  NoBlending,
  ShaderMaterial,
  UnsignedIntType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type Camera,
  type Scene,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { mix, rosePine as rp } from '../palette';
import { lin, NOISE_GLSL, SHAFTS, world } from './lighting';
import { ISO_RIGHT, ISO_UP } from './camera';

/**
 * From the linear HDR scene to the screen: a restrained bloom (only what is brighter than a lit
 * surface), a filmic curve that rolls off highlights without bleaching their hue, a miniature
 * tilt-shift blur toward the top and bottom, a vignette and a little grain.
 */

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** Half-size copy; the first one keeps only what is bright enough to glow. */
const DOWN = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uFirst;
varying vec2 vUv;
vec3 tap(vec2 o) {
  vec3 c = texture2D(tSrc, vUv + o * uTexel).rgb;
  if (uFirst > 0.5) {
    c = min(c, vec3(6.0));
    float m = max(c.r, max(c.g, c.b));
    c *= smoothstep(0.75, 1.5, m);
  }
  return c;
}
void main() {
  vec3 c = tap(vec2(0.0)) * 0.25;
  c += (tap(vec2(-1.0)) + tap(vec2(1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0))) * 0.125;
  c += (tap(vec2(2.0, 0.0)) + tap(vec2(-2.0, 0.0)) + tap(vec2(0.0, 2.0)) + tap(vec2(0.0, -2.0))) * 0.0625;
  gl_FragColor = vec4(c, 1.0);
}`;

const UP = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uGain;
varying vec2 vUv;
void main() {
  vec3 c = vec3(0.0);
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    float w = (2.0 - abs(float(x))) * (2.0 - abs(float(y))) / 16.0;
    c += texture2D(tSrc, vUv + vec2(float(x), float(y)) * uTexel).rgb * w;
  }
  gl_FragColor = vec4(c * uGain, 1.0);
}`;

/**
 * Reflections on wet ground. From this fixed isometric view a ray bounced off level ground always
 * travels straight up the screen, so a short march through the depth buffer finds what it hits.
 * The scene's alpha channel says how matte each pixel is.
 */
/**
 * Light streaks on rough wet ground: the same straight-up ray, but it gathers only what shines
 * (lamps, windows, neon), at half size. STREAK_BLUR then draws it out down the screen.
 */
const STREAK = /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tDepth;
uniform mat4 uViewProj;
uniform mat4 uInvViewProj;
varying vec2 vUv;
void main() {
  gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
  float z = texture2D(tDepth, vUv).r;
  if (z > 0.9999) return;
  vec3 p = (uInvViewProj * vec4(vec3(vUv, z) * 2.0 - 1.0, 1.0)).xyz;
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 sum = vec3(0.0);
  for (int i = 0; i < STEPS; i++) {
    float t = (float(i) + 0.4 + grain) / float(STEPS);
    vec3 q = (uViewProj * vec4(p + vec3(-1.0, 1.0, -1.0) * t * 4.2, 1.0)).xyz * 0.5 + 0.5;
    if (q.y > 1.0) break;
    float gap = q.z - texture2D(tDepth, q.xy).r;
    if (gap < 0.0001 || gap > 0.006) continue;
    vec3 c = min(texture2D(tScene, q.xy).rgb, vec3(2.4));
    sum += c * smoothstep(1.12, 1.4, max(c.r, max(c.g, c.b))) * (1.0 - t) * (1.0 - t);
  }
  gl_FragColor = vec4(sum * 16.0 / float(STEPS), 1.0);
}`;

const STREAK_BLUR = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uStep;
varying vec2 vUv;
void main() {
  vec4 c = vec4(0.0);
  float ws = 0.0;
  for (int i = -7; i <= 7; i++) {
    float w = exp(-float(i * i) * 0.055);
    c += texture2D(tSrc, vUv + uStep * float(i)) * w;
    ws += w;
  }
  gl_FragColor = c / ws;
}`;

/** What standing water mirrors, at half size; alpha marks where there is water. Blurred before use. */
const MIRROR = /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tDepth;
uniform sampler2D uSkyTex;
uniform mat4 uViewProj;
uniform mat4 uInvViewProj;
uniform float uTime;
varying vec2 vUv;
${NOISE_GLSL}
void main() {
  gl_FragColor = vec4(0.0);
  if (1.0 - texture2D(tScene, vUv).a < 0.4) return;
  vec3 p = (uInvViewProj * vec4(vec3(vUv, texture2D(tDepth, vUv).r) * 2.0 - 1.0, 1.0)).xyz;
  vec2 swell = (vec2(vnoise(p.xz * 2.2 + uTime * 0.7), vnoise(p.zx * 2.2 - uTime * 0.6)) - 0.5) * 0.06;
  vec3 ray = normalize(vec3(-1.0 + swell.x, 1.0, -1.0 + swell.y));
  vec3 sky = texture2D(uSkyTex, vec2(vUv.x + swell.x * 0.2, 0.98 - vUv.y * 0.35 + swell.y * 0.1)).rgb * vec3(1.3, 2.3, 2.5) + vec3(0.03, 0.075, 0.1);
  vec3 mirror = sky;
  float stride = REACH / float(STEPS);
  for (int i = 0; i < STEPS; i++) {
    float t = stride * (float(i) + 0.6);
    vec3 q = (uViewProj * vec4(p + ray * t, 1.0)).xyz * 0.5 + 0.5;
    if (q.y > 1.0) break;
    float gap = q.z - texture2D(tDepth, q.xy).r;
    if (gap < 0.0001 || gap > 0.0036) continue;
    // Close in on the surface, or the image would step with the stride.
    float a = t - stride, b = t;
    for (int j = 0; j < 4; j++) {
      float mid = (a + b) * 0.5;
      vec3 m = (uViewProj * vec4(p + ray * mid, 1.0)).xyz * 0.5 + 0.5;
      if (m.z - texture2D(tDepth, m.xy).r > 0.0001) { b = mid; q = m; } else a = mid;
    }
    // Things standing over the water show clearly; the farther up they are, the more the sky takes over.
    vec3 hit = min(texture2D(tScene, q.xy).rgb, vec3(1.5)) * vec3(0.6, 0.7, 0.75);
    mirror = mix(mix(sky * 0.45, hit, 0.85), sky, smoothstep(0.12, 0.8, b / REACH));
    break;
  }
  gl_FragColor = vec4(mirror, 1.0);
}`;

/** Lays the streaks on wet ground and the blurred mirror image on water, stirred by raindrop rings. */
const REFLECT = /* glsl */ `
uniform sampler2D tStreak;
uniform sampler2D tMirror;
uniform sampler2D tScene;
uniform sampler2D tDepth;
uniform mat4 uInvViewProj;
uniform float uTime;
uniform float uRain;
uniform vec3 uFlashColor;
uniform float uFlash;
varying vec2 vUv;
${NOISE_GLSL}
/** Rings from raindrops: each cell of a loose grid gets a drop at its own time and place. */
vec2 ripples(vec2 p) {
  vec2 n = vec2(0.0);
  for (int k = 0; k < 2; k++) {
    vec2 q = p * (k == 0 ? 1.5 : 2.6) + float(k) * 5.7;
    vec2 cell = floor(q);
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
      vec2 c = cell + vec2(float(i), float(j));
      float r = hash21(c + float(k) * 13.0);
      if (r > 0.34) continue; // calm water between drops
      float t = uTime * (0.7 + 0.6 * r) + r * 29.0;
      float life = fract(t);
      vec2 at = c + vec2(hash21(c + floor(t)), hash21(c + floor(t) + 3.3));
      vec2 d = q - at;
      float dist = length(d);
      float ring = (dist - life * 1.1) * 14.0;
      n += d / max(dist, 0.02) * sin(ring) * exp(-ring * ring * 0.16) * (1.0 - life) * (1.0 - life);
    }
  }
  return n * uRain;
}
void main() {
  vec4 s = texture2D(tScene, vUv);
  float k = 1.0 - s.a;
  if (k < 0.012) { gl_FragColor = vec4(s.rgb, 1.0); return; }
  vec3 p = (uInvViewProj * vec4(vec3(vUv, texture2D(tDepth, vUv).r) * 2.0 - 1.0, 1.0)).xyz;
  float water = smoothstep(0.38, 0.62, k);
  // Rough wet ground: soft streaks, broken up by the unevenness of the turf.
  vec2 wob = (vec2(vnoise(p.xz * 2.2), vnoise(p.zx * 2.2 + 7.1)) - 0.5) * vec2(0.0035, 0.016);
  vec3 c = s.rgb + texture2D(tStreak, vUv + wob).rgb * k * STREAK_GAIN * (1.0 - water);
  if (water > 0.0) {
    vec2 rip = ripples(p.xz) * water;
    vec4 m = texture2D(tMirror, vUv + rip * 0.006);
    c = mix(c, m.rgb / max(m.a, 0.02), k * 0.8 * water * smoothstep(0.02, 0.2, m.a));
    // The rings themselves catch the sky.
    c += (vec3(0.30, 0.38, 0.46) + uFlashColor * uFlash) * max(dot(rip, vec2(-0.6, -0.5)), 0.0) * 0.3;
  }
  gl_FragColor = vec4(c, 1.0);
}`;

const FINAL = /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tDepth;
uniform sampler2D tBloom;
uniform sampler2D uSkyTex;
uniform float uBloom;
uniform vec2 uTexel;
uniform float uFocus;
uniform float uMaxPx;
uniform float uSeed;
uniform float uAspect;
/** The view in screen-plane world units: center, then width and height. */
uniform vec4 uView;
/** Each shaft in the same units: a point it passes through, and its radius. */
uniform vec3 uBeams[${SHAFTS}];
uniform vec2 uBeamDir;
uniform vec3 uBeamCol;
uniform float uShafts;
uniform float uTime;
varying vec2 vUv;
${NOISE_GLSL}
/** Sun in the wet air: soft-edged bands from the upper left that end where they land. */
float shafts() {
  vec2 p = uView.xy + (vUv - 0.5) * uView.zw;
  float sum = 0.0;
  for (int k = 0; k < ${SHAFTS}; k++) {
    vec2 d = p - uBeams[k].xy;
    float along = dot(d, uBeamDir), r = uBeams[k].z;
    float across = dot(d, vec2(-uBeamDir.y, uBeamDir.x)) / r;
    across *= 1.0 + 0.012 * max(along, 0.0); // they narrow toward the gap they come from
    if (abs(across) > 1.0) continue;
    // A few streaks of different brightness make up each one.
    float streak = 0.2 + 0.8 * smoothstep(0.3, 0.66, vnoise(vec2(across * 3.4 + float(k) * 7.0, uTime * 0.05)));
    sum += smoothstep(1.0, 0.7, abs(across)) * streak * smoothstep(-r * 0.7, r * 1.1, along) * (0.45 + 0.55 * smoothstep(8.0, 34.0, along)) * smoothstep(75.0, 30.0, along);
  }
  return sum;
}
vec3 filmic(vec3 c) {
  // A soft shoulder from 0.6 up. Half of it is applied to brightness alone, which keeps gold gold.
  const float A = 0.6;
  float m = max(max(c.r, c.g), max(c.b, 1e-4));
  float t = m < A ? m : A + (1.0 - A) * (1.0 - exp(-(m - A) / (1.0 - A)));
  vec3 hue = c * (t / m);
  vec3 each = mix(c, A + (1.0 - A) * (1.0 - exp(-(c - A) / (1.0 - A))), step(A, c));
  return mix(hue, each, 0.45);
}
void main() {
  vec3 c = texture2D(tScene, vUv).rgb;
  float s = smoothstep(0.24, 0.56, abs(vUv.y - uFocus)) * uMaxPx;
  if (s > 0.3) {
    for (int i = 1; i < 13; i++) {
      float a = float(i) * 2.39996;
      c += min(texture2D(tScene, vUv + vec2(cos(a), sin(a)) * sqrt(float(i) / 12.0) * s * uTexel).rgb, vec3(4.0));
    }
    c /= 13.0;
  }
  c += texture2D(tBloom, vUv).rgb * uBloom;
  // Thin mist in front of everything, from the sky pass.
  vec4 sky = texture2D(uSkyTex, vUv);
  c = mix(c, sky.rgb * 1.3, sky.a * 0.16);
  float open = mix(0.3, 1.0, step(0.9999, texture2D(tDepth, vUv).r)); // mostly behind the islands, so they keep their darks
  c += uBeamCol * shafts() * uShafts * open * smoothstep(0.97, 0.72, vUv.y); // none behind the name and buttons
  vec2 v = (vUv - vec2(0.5, 0.52)) * vec2(mix(1.0, uAspect, 0.35), 1.0);
  c *= mix(1.0, 0.55, smoothstep(0.35, 0.95, length(v) * 1.25));
  c = pow(filmic(c * 1.18), vec3(1.0 / 2.2));
  // A touch more contrast around the middle, then grain, which also hides banding in the sky.
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.16);
  c += (hash21(gl_FragCoord.xy + uSeed) - 0.5) * 0.022;
  gl_FragColor = vec4(c, 1.0);
}`;

const LEVELS = 5;

export class PostFx {
  /** Off: no bloom or tilt-shift. */
  enabled = true;
  /** Tilt-shift focus line, as a fraction of the screen height from the top. */
  private focus = 0.5;
  private focusTarget = 0.5;

  /** Off: puddles and wet ground keep their sheen but mirror nothing. */
  reflections = true;

  readonly sceneRT: WebGLRenderTarget;
  /** The scene with reflections added. */
  private readonly wetRT: WebGLRenderTarget;
  private readonly reflect: ShaderMaterial;
  private readonly streakRT = [0, 1].map(() => new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false }));
  private readonly mirrorRT = [0, 1].map(() => new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false }));
  private readonly streak: ShaderMaterial;
  private readonly mirror: ShaderMaterial;
  private readonly streakBlur: ShaderMaterial;
  private readonly mips: WebGLRenderTarget[] = [];
  private readonly down: ShaderMaterial;
  private readonly up: ShaderMaterial;
  private readonly final: ShaderMaterial;
  private readonly quad = new FullScreenQuad();

  constructor(private readonly renderer: WebGLRenderer, private readonly isPhone: boolean) {
    this.sceneRT = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: renderer.getPixelRatio() < 1.8 ? 4 : 0 });
    this.sceneRT.depthTexture = new DepthTexture(1, 1, UnsignedIntType);
    this.wetRT = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
    for (let i = 0; i < LEVELS; i++) this.mips.push(new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false }));
    const pass = (fragmentShader: string, uniforms: ShaderMaterial['uniforms'], blending: typeof NoBlending | typeof AdditiveBlending = NoBlending) =>
      new ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, blending, depthTest: false, depthWrite: false });
    const viewProj = { value: new Matrix4() }, invViewProj = { value: new Matrix4() };
    this.streak = pass(STREAK, {
      tScene: { value: this.sceneRT.texture },
      tDepth: { value: this.sceneRT.depthTexture },
      uViewProj: viewProj,
      uInvViewProj: invViewProj,
    });
    this.streak.defines = { STEPS: isPhone ? 14 : 26 };
    this.streakBlur = pass(STREAK_BLUR, { tSrc: { value: null }, uStep: { value: new Vector2() } });
    this.mirror = pass(MIRROR, {
      tScene: { value: this.sceneRT.texture },
      tDepth: { value: this.sceneRT.depthTexture },
      uSkyTex: world.uSkyTex,
      uTime: world.uTime,
      uViewProj: viewProj,
      uInvViewProj: invViewProj,
    });
    this.mirror.defines = { STEPS: isPhone ? 12 : 22, REACH: '7.0' };
    this.reflect = pass(REFLECT, {
      tMirror: { value: this.mirrorRT[0].texture },
      tStreak: { value: this.streakRT[0].texture },
      tScene: { value: this.sceneRT.texture },
      tDepth: { value: this.sceneRT.depthTexture },
      uTime: world.uTime,
      uRain: world.uRain,
      uFlash: world.uFlash,
      uFlashColor: world.uFlashColor,
      uInvViewProj: invViewProj,
    });
    this.reflect.defines = { STREAK_GAIN: '1.9' };
    this.down = pass(DOWN, { tSrc: { value: null }, uTexel: { value: new Vector2() }, uFirst: { value: 0 } });
    this.up = pass(UP, { tSrc: { value: null }, uTexel: { value: new Vector2() }, uGain: { value: 1 } }, AdditiveBlending);
    this.final = pass(FINAL, {
      tScene: { value: this.sceneRT.texture },
      tDepth: { value: this.sceneRT.depthTexture },
      tBloom: { value: this.mips[0].texture },
      uSkyTex: world.uSkyTex,
      uBloom: { value: 0.38 },
      uTexel: { value: new Vector2() },
      uFocus: { value: 0.5 },
      uMaxPx: { value: 0 },
      uSeed: { value: 0 },
      uAspect: { value: 1 },
      uView: { value: new Vector4() },
      uBeams: { value: world.uShaftAt.value.map(() => new Vector3()) },
      uBeamDir: { value: new Vector2(world.uKeyDir.value.dot(ISO_RIGHT), world.uKeyDir.value.dot(ISO_UP)).normalize() },
      uBeamCol: { value: lin(mix(rp.gold, rp.text, 0.3), 0.17) },
      uShafts: world.uShafts,
      uTime: world.uTime,
    });
  }

  setSize(w: number, h: number) {
    const dpr = this.renderer.getPixelRatio();
    const W = Math.max(1, Math.floor(w * dpr));
    const H = Math.max(1, Math.floor(h * dpr));
    this.sceneRT.setSize(W, H);
    this.wetRT.setSize(W, H);
    for (const t of [...this.streakRT, ...this.mirrorRT]) t.setSize(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2)));
    // Bloom works at half CSS resolution whatever the screen density, so its reach stays the same.
    this.mips.forEach((m, i) => m.setSize(Math.max(1, Math.round(w / 2 ** (i + 1))), Math.max(1, Math.round(h / 2 ** (i + 1)))));
    this.final.uniforms.uTexel.value.set(1 / W, 1 / H);
    this.final.uniforms.uAspect.value = w / h;
    world.uRes.value.set(W, H);
  }

  /** What the camera sees, in screen-plane world units, so the shafts stay put as it moves. */
  view(cx: number, cy: number, w: number, h: number) {
    const u = this.final.uniforms;
    u.uView.value.set(cx, cy, w, h);
    world.uShaftAt.value.forEach((s, i) => {
      const p = new Vector3(s.x, s.y, s.z);
      u.uBeams.value[i].set(p.dot(ISO_RIGHT), p.dot(ISO_UP), Math.max(s.w, 0.001));
    });
  }

  /** Where the eye is: the tilt-shift band eases toward this screen height (0 top, 1 bottom). */
  setFocus(fromTop: number, snap = false) {
    this.focusTarget = Math.min(0.85, Math.max(0.15, fromTop));
    if (snap) this.focus = this.focusTarget;
  }

  /** True while the focus band is still easing (so reduced-motion rendering keeps drawing). */
  update(dt: number, reduced: boolean): boolean {
    const d = this.focusTarget - this.focus;
    if (Math.abs(d) < 0.001) return false;
    this.focus += reduced ? d : d * (1 - Math.exp(-dt * 3));
    return true;
  }

  private pass(m: ShaderMaterial, target: WebGLRenderTarget | null) {
    this.quad.material = m;
    this.renderer.setRenderTarget(target);
    this.quad.render(this.renderer);
  }

  render(scene: Scene, camera: Camera, still: boolean) {
    const r = this.renderer;
    r.setRenderTarget(this.sceneRT);
    r.clear();
    r.render(scene, camera);

    r.autoClear = false;
    let lit = this.sceneRT.texture;
    if (this.reflections) {
      const u = this.mirror.uniforms;
      (u.uViewProj.value as Matrix4).multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      (u.uInvViewProj.value as Matrix4).copy(u.uViewProj.value).invert();
      const [a, b] = this.streakRT, blur = this.streakBlur.uniforms;
      this.pass(this.streak, a);
      blur.tSrc.value = a.texture;
      blur.uStep.value.set(0, 1.6 / a.height);
      this.pass(this.streakBlur, b);
      blur.tSrc.value = b.texture;
      blur.uStep.value.set(0.8 / a.width, 0);
      this.pass(this.streakBlur, a);
      const [c, d] = this.mirrorRT;
      this.pass(this.mirror, c);
      blur.tSrc.value = c.texture;
      blur.uStep.value.set(0, 0.55 / c.height);
      this.pass(this.streakBlur, d);
      blur.tSrc.value = d.texture;
      blur.uStep.value.set(0.3 / c.width, 0);
      this.pass(this.streakBlur, c);
      this.pass(this.reflect, this.wetRT);
      lit = this.wetRT.texture;
    }
    if (this.enabled) {
      let src: Texture = lit;
      this.mips.forEach((m, i) => {
        const u = this.down.uniforms;
        u.tSrc.value = src;
        u.uFirst.value = i === 0 ? 1 : 0;
        u.uTexel.value.set(0.5 / m.width, 0.5 / m.height);
        this.pass(this.down, m);
        src = m.texture;
      });
      for (let i = LEVELS - 1; i > 0; i--) {
        const u = this.up.uniforms;
        u.tSrc.value = this.mips[i].texture;
        u.uTexel.value.set(1 / this.mips[i].width, 1 / this.mips[i].height);
        u.uGain.value = 0.8;
        this.pass(this.up, this.mips[i - 1]);
      }
    }
    const u = this.final.uniforms;
    u.tScene.value = lit;
    u.uBloom.value = this.enabled ? 0.38 : 0;
    // Phones skip the blur: the screen is small, and it is the costliest part of this pass.
    u.uMaxPx.value = this.enabled && !this.isPhone ? 2.2 * r.getPixelRatio() : 0;
    u.uFocus.value = 1 - this.focus;
    u.uSeed.value = still ? 0 : (world.uTime.value * 61) % 97;
    this.pass(this.final, null);
    r.autoClear = true;
  }
}

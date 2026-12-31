import {
  AdditiveBlending,
  DepthTexture,
  HalfFloatType,
  NoBlending,
  ShaderMaterial,
  UnsignedIntType,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type Scene,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { NOISE_GLSL, world } from './lighting';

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

const FINAL = /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform sampler2D uSkyTex;
uniform float uBloom;
uniform vec2 uTexel;
uniform float uFocus;
uniform float uMaxPx;
uniform float uSeed;
uniform float uAspect;
varying vec2 vUv;
${NOISE_GLSL}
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
  c = mix(c, sky.rgb * 1.5, sky.a * 0.28);
  vec2 v = (vUv - vec2(0.5, 0.52)) * vec2(mix(1.0, uAspect, 0.35), 1.0);
  c *= mix(1.0, 0.55, smoothstep(0.35, 0.95, length(v) * 1.25));
  c = pow(filmic(c), vec3(1.0 / 2.2));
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

  readonly sceneRT: WebGLRenderTarget;
  private readonly mips: WebGLRenderTarget[] = [];
  private readonly down: ShaderMaterial;
  private readonly up: ShaderMaterial;
  private readonly final: ShaderMaterial;
  private readonly quad = new FullScreenQuad();

  constructor(private readonly renderer: WebGLRenderer, private readonly isPhone: boolean) {
    this.sceneRT = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: renderer.getPixelRatio() < 1.8 ? 4 : 0 });
    this.sceneRT.depthTexture = new DepthTexture(1, 1, UnsignedIntType);
    for (let i = 0; i < LEVELS; i++) this.mips.push(new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false }));
    const pass = (fragmentShader: string, uniforms: ShaderMaterial['uniforms'], blending: typeof NoBlending | typeof AdditiveBlending = NoBlending) =>
      new ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, blending, depthTest: false, depthWrite: false });
    this.down = pass(DOWN, { tSrc: { value: null }, uTexel: { value: new Vector2() }, uFirst: { value: 0 } });
    this.up = pass(UP, { tSrc: { value: null }, uTexel: { value: new Vector2() }, uGain: { value: 1 } }, AdditiveBlending);
    this.final = pass(FINAL, {
      tScene: { value: this.sceneRT.texture },
      tBloom: { value: this.mips[0].texture },
      uSkyTex: world.uSkyTex,
      uBloom: { value: 0.3 },
      uTexel: { value: new Vector2() },
      uFocus: { value: 0.5 },
      uMaxPx: { value: 0 },
      uSeed: { value: 0 },
      uAspect: { value: 1 },
    });
  }

  setSize(w: number, h: number) {
    const dpr = this.renderer.getPixelRatio();
    const W = Math.max(1, Math.floor(w * dpr));
    const H = Math.max(1, Math.floor(h * dpr));
    this.sceneRT.setSize(W, H);
    // Bloom works at half CSS resolution whatever the screen density, so its reach stays the same.
    this.mips.forEach((m, i) => m.setSize(Math.max(1, Math.round(w / 2 ** (i + 1))), Math.max(1, Math.round(h / 2 ** (i + 1)))));
    this.final.uniforms.uTexel.value.set(1 / W, 1 / H);
    this.final.uniforms.uAspect.value = w / h;
    world.uRes.value.set(W, H);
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
    if (this.enabled) {
      let src: Texture = this.sceneRT.texture;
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
    u.uBloom.value = this.enabled ? 0.3 : 0;
    // Phones skip the blur: the screen is small, and it is the costliest part of this pass.
    u.uMaxPx.value = this.enabled && !this.isPhone ? 2.2 * r.getPixelRatio() : 0;
    u.uFocus.value = 1 - this.focus;
    u.uSeed.value = still ? 0 : (world.uTime.value * 61) % 97;
    this.pass(this.final, null);
    r.autoClear = true;
  }
}

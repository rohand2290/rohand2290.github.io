import { Color, HalfFloatType, NoBlending, ShaderMaterial, Vector2, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { mix, rosePine as rp } from '../palette';
import { lin, NOISE_GLSL, world } from './lighting';

/**
 * The sky: a vertical gradient with banks of cloud at three depths and a sea of cloud under the
 * islands. Drawn small and stretched, since it is all soft. Each bank is lit by comparing its
 * density with the density a little nearer the light, which gives it a bright crown and a dark
 * belly. Alpha carries the thin mist that drifts in front of the islands.
 */
const FRAG = /* glsl */ `
varying vec2 vUv;
uniform float uTime;
uniform float uAspect;
uniform vec2 uPan;
uniform float uClear;
uniform float uFlash;
uniform float uFlashX;
uniform vec3 uFlashColor;
uniform vec3 uTopCol;
uniform vec3 uMidCol;
uniform vec3 uLowCol;
uniform vec3 uShade;
uniform vec3 uLit;
uniform vec3 uGlowCol;
${NOISE_GLSL}
/** Distance to the nearest of a scatter of points: inverted, it makes round heads of cloud. */
float cell(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float d = 1.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y));
    vec2 r = o + vec2(hash21(i + o), hash21(i + o + 41.3)) - f;
    d = min(d, dot(r, r));
  }
  return 1.0 - sqrt(d);
}
/** Cauliflower density: big heads, with smaller ones crowding their edges. */
float puff(vec2 p) {
  float b = vnoise(p * 0.55) * 0.42;
  float d = cell(p + b) * 0.5 + cell(p * 2.3 + 3.1) * 0.22;
  #if OCTAVES > 2
  d += cell(p * 5.1 + 8.7) * 0.1 + vnoise(p * 9.0) * 0.05;
  #endif
  return b + d;
}
float fbm(vec2 p) { return vnoise(p) * 0.6 + vnoise(p * 2.1 + 5.0) * 0.4; }
void main() {
  float y = vUv.y;
  vec2 q = vec2(vUv.x * uAspect, y);
  vec3 col = mix(uLowCol, uMidCol, smoothstep(0.0, 0.45, y));
  col = mix(col, uTopCol, smoothstep(0.4, 1.0, y));
  // A pale break in the weather, low behind the islands.
  col += uGlowCol * exp(-pow((y - 0.42) * 3.2, 2.0)) * exp(-pow((vUv.x - 0.55) * 1.5, 2.0));

  for (int i = 0; i < 4; i++) {
    float k = float(i) / 3.0;
    // Far banks are high, small and slow; the nearest is the sea of cloud along the bottom.
    float scale = mix(3.6, 2.1, k);
    vec2 p = (q + uPan * mix(0.12, 0.5, k)) * vec2(scale, scale * 1.9) + vec2(uTime * mix(0.006, 0.02, k), float(i) * 11.7);
    // Three thin banks with calm air between them, and a sea that rises at the bottom.
    float band = i == 3 ? smoothstep(0.36, -0.02, y) * 1.0 - 0.6
               : exp(-pow((y - (i == 0 ? 0.93 : i == 1 ? 0.68 : 0.36)) * (i == 0 ? 6.0 : 9.0), 2.0)) * 0.5 - 0.56;
    // Long gaps, so a bank is a few separate drifts rather than a stripe.
    band += (vnoise(vec2(p.x * 0.42 + float(i) * 3.0, float(i) * 9.0)) - 0.5) * 0.62 - uClear * (i == 3 ? 0.05 : 0.1);
    float d = puff(p) + band - 0.3;
    if (d <= 0.0) continue;
    float above = puff(p + vec2(-0.1, 0.2)) + band - 0.3;
    // Crowns catch the light; the body falls away into shade.
    float lit = clamp(0.42 + (d - above) * 1.5, 0.0, 1.0) * mix(1.0, 0.4, smoothstep(0.05, 0.5, d));
    vec3 c = mix(uShade, uLit, lit) * mix(0.8, 1.05, k);
    c = mix(c, col, mix(0.55, 0.12, k)); // distance
    // Lightning glows inside the cloud nearest the bolt.
    float near = exp(-pow((vUv.x - uFlashX) * 2.2, 2.0)) * smoothstep(0.1, 0.8, y + 0.25);
    c += uFlashColor * uFlash * near * (0.1 + 0.6 * lit + 0.25 * smoothstep(0.0, 0.4, d));
    col = mix(col, c, smoothstep(0.0, mix(0.2, 0.12, k), d) * mix(0.85, 0.97, k));
  }
  col += uFlashColor * uFlash * 0.05;
  float mist = smoothstep(0.34, 0.0, y) * smoothstep(0.35, 0.75, fbm(q * vec2(1.6, 3.4) + uPan * 0.8 + vec2(uTime * 0.03, 3.0)));
  gl_FragColor = vec4(col, mist);
}`;

export class Sky {
  readonly target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
  private readonly material: ShaderMaterial;
  private readonly quad: FullScreenQuad;
  private clear = 0;
  private clearGoal = 0;

  constructor(private readonly isPhone: boolean) {
    this.material = new ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: FRAG,
      defines: { OCTAVES: isPhone ? 2 : 3 },
      uniforms: {
        uTime: world.uTime,
        uFlash: world.uFlash,
        uFlashX: world.uFlashX,
        uFlashColor: world.uFlashColor,
        uAspect: { value: 1 },
        uPan: { value: new Vector2() },
        uClear: { value: 0 },
        uTopCol: { value: new Color() },
        uMidCol: { value: new Color() },
        uLowCol: { value: new Color() },
        uShade: { value: new Color() },
        uLit: { value: new Color() },
        uGlowCol: { value: new Color() },
      },
      blending: NoBlending,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.material);
    world.uSkyTex.value = this.target.texture;
    this.tint();
  }

  private tint() {
    const u = this.material.uniforms;
    const set = (key: string, storm: Color, clear: Color) => (u[key].value as Color).lerpColors(storm, clear, this.clear);
    u.uClear.value = this.clear;
    set('uTopCol', lin(rp.base), lin(mix(rp.surface, rp.iris, 0.06)));
    set('uMidCol', lin(mix(rp.overlay, rp.iris, 0.05)), lin(mix(rp.highlightMed, rp.iris, 0.12)));
    set('uLowCol', lin(mix(rp.overlay, rp.iris, 0.12)), lin(mix(rp.highlightHigh, rp.rose, 0.18)));
    set('uShade', lin(rp.surface), lin(mix(rp.overlay, rp.iris, 0.12)));
    set('uLit', lin(mix(rp.highlightHigh, rp.iris, 0.16)), lin(mix(rp.muted, rp.rose, 0.4)));
    set('uGlowCol', lin(rp.iris, 0.05), lin(mix(rp.rose, rp.gold, 0.4), 0.16));
  }

  setClear(on: boolean, snap: boolean) {
    this.clearGoal = on ? 1 : 0;
    if (snap) this.clear = this.clearGoal;
    this.tint();
  }

  setSize(w: number, h: number) {
    const k = this.isPhone ? 2.5 : 2.2; // CSS pixels per sky pixel
    this.target.setSize(Math.max(1, Math.round(w / k)), Math.max(1, Math.round(h / k)));
    this.material.uniforms.uAspect.value = w / h;
  }

  /** Eases between weathers. True while it is still changing. */
  update(dt: number, reduced: boolean): boolean {
    if (Math.abs(this.clear - this.clearGoal) < 0.002) return false;
    this.clear += (this.clearGoal - this.clear) * (reduced ? 1 : 1 - Math.exp(-dt * 2.5));
    this.tint();
    return true;
  }

  /** `panX`, `panY`: how far the view has moved, in screen heights. */
  render(renderer: WebGLRenderer, panX: number, panY: number) {
    (this.material.uniforms.uPan.value as Vector2).set(panX, panY);
    renderer.setRenderTarget(this.target);
    this.quad.render(renderer);
  }
}

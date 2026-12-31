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
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < OCTAVES; i++) {
    s += a * vnoise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
    a *= 0.5;
  }
  return s;
}
/** Rounded, billowing density: folded noise makes puffs with creases between them. */
float puff(vec2 p) {
  float b = fbm(p);
  float f = 1.0 - abs(vnoise(p * 2.3 + b * 1.4) * 2.0 - 1.0);
  return b * 0.8 + f * 0.16;
}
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
    float scale = mix(3.4, 1.9, k);
    vec2 p = (q + uPan * mix(0.12, 0.5, k)) * vec2(scale, scale * 1.9) + vec2(uTime * mix(0.006, 0.016, k), float(i) * 11.7);
    float band = i == 3 ? smoothstep(0.42, -0.06, y) * 0.62 - 0.16
                        : exp(-pow((y - (0.86 - 0.23 * float(i))) * 6.0, 2.0)) * 0.34 - 0.2;
    float d = puff(p) + band - 0.42 + uClear * (i == 3 ? 0.0 : -0.07);
    if (d <= 0.0) continue;
    float dl = puff(p + vec2(-0.13, 0.26)) + band - 0.42;
    float lit = clamp(0.42 + (d - dl) * 2.6, 0.0, 1.0);
    vec3 c = mix(uShade, uLit, lit * lit) * mix(0.62, 1.0, k);
    // Lightning glows inside the cloud nearest the bolt.
    float near = exp(-pow((vUv.x - uFlashX) * 2.2, 2.0)) * smoothstep(0.1, 0.8, y + 0.25);
    c += uFlashColor * uFlash * near * (0.12 + 0.75 * smoothstep(0.0, 0.3, d));
    float a = smoothstep(0.0, 0.16, d) * mix(0.75, 0.96, k);
    col = mix(col, c, a);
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
      defines: { OCTAVES: isPhone ? 4 : 5 },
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

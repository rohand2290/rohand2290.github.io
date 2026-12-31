import { Color, HalfFloatType, NoBlending, ShaderMaterial, Vector2, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { mix, rosePine as rp } from '../palette';
import { lin, NOISE_GLSL, world } from './lighting';

/**
 * The sky: a vertical gradient, two rows of separate cumulus drifting high up, and three rows of
 * a cloud sea under the islands, painted far to near. A row is a line of round heads standing on
 * columns, so every cloud has a drawn outline; smaller heads crowd its surface. Light comes from
 * the upper left, and each row sinks into mist at its foot, which parts it from the row in front.
 * Alpha carries the thin mist that drifts in front of the islands.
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
uniform vec3 uMist;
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
/** How far inside a row of cloud p is, in head widths. The row stands on y = 0; towers reach "rise". */
float heads(vec2 p, float seed, float gap, float rise) {
  float d = -1.0;
  float at = floor(p.x);
  for (int i = -2; i <= 2; i++) {
    float id = at + float(i);
    float a = hash21(vec2(id, seed)), b = hash21(vec2(id + 57.0, seed));
    // A slow swell along the row makes towers, shoulders and gaps, instead of an even hedge.
    float e = smoothstep(gap, gap + 0.5, vnoise(vec2(id * 0.36 + seed * 7.3, seed)));
    if (gap > 0.0 && e <= 0.02) continue;
    vec2 v = p - vec2(id + 0.5 + (b - 0.5) * 0.6, (e * 0.8 + a * 0.2) * rise);
    // The sea stands on columns that widen downward; loose clouds are round puffs.
    if (gap > 0.0) v.y *= v.y < 0.0 ? 0.62 : 1.0;
    else v = vec2(v.x / (1.0 + max(-v.y, 0.0) * 0.45), max(v.y, 0.0));
    d = max(d, (0.42 + 0.4 * a) * mix(gap > 0.0 ? 0.12 : 0.6, 1.0, e) - length(v));
  }
  d += (cell(p * 2.3 + seed) - 0.6) * 0.34;
  #if OCTAVES > 2
  d += (cell(p * 5.2 + seed * 3.0) - 0.6) * 0.12;
  #endif
  return d;
}
float fbm(vec2 p) { return vnoise(p) * 0.6 + vnoise(p * 2.1 + 5.0) * 0.4; }
void main() {
  float y = vUv.y;
  vec2 q = vec2(vUv.x * uAspect, y);
  vec3 col = mix(uLowCol, uMidCol, smoothstep(0.0, 0.45, y));
  col = mix(col, uTopCol, smoothstep(0.4, 1.0, y));
  // A pale break in the weather, low behind the islands.
  col += uGlowCol * exp(-pow((y - 0.42) * 3.2, 2.0)) * exp(-pow((vUv.x - 0.55) * 1.5, 2.0));

  float narrow = mix(1.55, 1.0, smoothstep(0.5, 1.4, uAspect));
  for (int i = 0; i < 5; i++) {
    float k = float(i) / 4.0;
    bool sea = i > 1;
    float foot = i == 0 ? 0.8 : i == 1 ? 0.5 : i == 2 ? 0.2 : i == 3 ? 0.08 : -0.06;
    float scale = (i == 0 ? 7.5 : i == 1 ? 5.4 : i == 2 ? 6.0 : i == 3 ? 4.4 : 3.2) * narrow;
    float seed = float(i) * 3.7 + 1.0;
    vec2 p = vec2(q.x + uPan.x * mix(0.1, 0.45, k) + uTime * mix(0.0012, 0.005, k), y - foot + clamp(uPan.y, -1.0, 1.0) * 0.05 * k) * scale;
    p.x += seed * 5.0;
    float rise = sea ? 0.75 : 0.6;
    if (p.y > rise + 1.2 || (!sea && p.y < -0.6)) continue;
    float gap = sea ? -0.1 : 0.42 + uClear * 0.05;
    float d = heads(p, seed, gap, rise);
    // The high clouds have flat, frayed bases.
    float body = sea ? 1.0 : smoothstep(-0.32, 0.12, p.y + (vnoise(p * vec2(1.6, 3.0)) - 0.5) * 0.3);
    float a = smoothstep(0.0, 0.07, d) * body;
    if (a <= 0.0) continue;
    float toward = heads(p + vec2(-0.1, 0.17), seed, gap, rise);
    float lit = clamp(0.3 + (d - toward) * 2.1, 0.0, 1.0);
    // Depth below the crowns: bright tops, shaded bellies.
    float low = smoothstep(rise + 0.5, -0.35, p.y);
    vec3 c = mix(uShade, uLit, lit * mix(1.0, 0.5, low));
    c += uLit * smoothstep(0.16, 0.02, d) * smoothstep(0.35, 0.8, lit) * 0.3; // silver lining
    c = mix(c, col, mix(0.45, 0.08, k)); // distance
    if (sea) c = mix(c, uMist, smoothstep(rise * 0.9, -0.45, p.y) * 0.92);
    // Lightning glows inside the cloud nearest the bolt.
    float near = exp(-pow((vUv.x - uFlashX) * 2.2, 2.0)) * smoothstep(0.1, 0.8, y + 0.25);
    c += uFlashColor * uFlash * near * (0.08 + 0.7 * lit);
    col = mix(col, c, a * (sea ? 1.0 : 0.94));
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
        uMist: { value: new Color() },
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
    set('uTopCol', lin(rp.base), lin(mix(rp.overlay, rp.iris, 0.1)));
    set('uMidCol', lin(mix(rp.overlay, rp.iris, 0.05)), lin(mix(rp.highlightHigh, rp.rose, 0.26)));
    set('uLowCol', lin(mix(rp.overlay, rp.iris, 0.12)), lin(mix(rp.muted, rp.rose, 0.35)));
    set('uShade', lin(mix(rp.surface, rp.overlay, 0.5)), lin(mix(rp.highlightMed, rp.iris, 0.3)));
    set('uLit', lin(mix(rp.muted, rp.iris, 0.22)), lin(mix(rp.rose, rp.love, 0.12), 0.92));
    set('uGlowCol', lin(rp.iris, 0.05), lin(mix(rp.rose, rp.gold, 0.55), 0.3));
    set('uMist', lin(mix(rp.overlay, rp.iris, 0.04)), lin(mix(rp.highlightMed, rp.iris, 0.34)));
  }

  setClear(on: boolean, snap: boolean) {
    this.clearGoal = on ? 1 : 0;
    if (snap) this.clear = this.clearGoal;
    this.tint();
  }

  setSize(w: number, h: number) {
    const k = this.isPhone ? 2.2 : 1.7; // CSS pixels per sky pixel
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

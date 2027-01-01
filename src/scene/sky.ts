import { Color, HalfFloatType, NoBlending, ShaderMaterial, Vector2, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { mix, palette, rosePine as rp } from '../palette';
import { lin, NOISE_GLSL, world } from './lighting';

/** The clouds' shapes. Also drawn into the loading page's pictures (scripts/loading-art.mjs). */
export const CLOUD_GLSL = /* glsl */ `
/** Distance to the nearest of a scatter of points: inverted, it makes round heads of cloud. */
float cell(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float d = 1.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y));
    vec2 r = o + vec2(hash21(i + o), hash21(i + o + 41.3)) - f;
    d = min(d, dot(r, r));
  }
  return 1.07 - sqrt(d + 0.05); // rounded, or every head would come to a point
}
/** How far inside a row of cloud p is, in head widths. Each bank is a broad heap, tallest off-center,
 *  on a flat base at y = 0. "wide" is the room each has: close together they overlap into a sea. */
float bank(vec2 p, float seed, float gap, float wide) {
  float d = -1.0;
  float at = floor(p.x / wide - 0.5);
  for (int i = 0; i <= 1; i++) {
    float id = at + float(i);
    float a = hash21(vec2(id, seed)), b = hash21(vec2(id + 57.0, seed));
    if (a < gap) continue;
    vec2 v = p - vec2((id + 0.5 + (b - 0.5) * 0.3) * wide, (b - 0.5) * 0.7);
    float w = 0.8 + 0.5 * a, lean = (b - 0.5) * 0.9;
    v.y *= v.y > 0.0 ? 1.0 : wide < 3.0 ? 0.5 : 2.1; // in the sea the bodies reach down into the haze, so no sky shows under them
    v.y /= wide < 3.0 || v.y < 0.0 ? 1.0 : 1.0 + 0.75 * a; // some high clouds pile up into towers
    for (int j = 0; j < 7; j++) {
      float x = float(j) / 3.0 - 1.0;
      float h = hash21(vec2(id * 7.0 + float(j), seed + 3.0));
      float tall = max(1.0 - (x - lean) * (x - lean) * 0.75, 0.0);
      d = max(d, (0.32 + 0.29 * tall) * (0.8 + 0.4 * h) - length(v - vec2(x * w, tall * (0.1 + 0.42 * h))));
    }
  }
  // Smaller heads crowd the crowns; the base stays smooth.
  float crown = smoothstep(-0.15, 0.25, p.y);
  d += (cell(p * 2.3 + seed) - 0.6) * mix(0.06, 0.17, crown);
  #if OCTAVES > 2
  d += (cell(p * 5.2 + seed * 3.0) - 0.6) * 0.06 * crown;
  #endif
  return d;
}
`;

/**
 * The sky: a vertical gradient, separate banks of cumulus drifting high up with a fainter layer behind, and four rows of
 * a cloud sea under the islands, painted far to near. A row is a line of broad heaps of
 * round heads, so every cloud has a drawn outline; smaller heads crowd its surface. Light comes from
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
uniform vec3 uEdge;
uniform vec3 uIslet;
uniform vec3 uLawn;
${NOISE_GLSL}
${CLOUD_GLSL}/** A far-off islet seen from above, like the near ones: an oval lawn with a stand of firs or a round tree, on broken rock
 *  that tapers off-center. x: cover, y: how much of it is lawn and leaf rather than rock, z: how lit it is. */
vec3 islet(vec2 p, float id) {
  float a = hash21(vec2(id, 2.0)), b = hash21(vec2(id, 4.0));
  float w = 0.65 + 0.7 * a, x = p.x / w;
  float wob = vnoise(vec2(p.x * 3.5, id * 7.0));
  float rim = sqrt(max(1.0 - x * x, 0.0)) * (0.2 + 0.06 * sin(p.x * 4.0 + id * 3.0));
  float lawn = smoothstep(0.0, 0.05, rim - abs(p.y));
  // The rock hangs in two or three uneven teeth, each with a lit and a shaded side.
  float lean = x - (b - 0.5) * 0.6, teeth = abs(fract(p.x * 1.7 + b) - 0.5) * 2.0;
  float keel = (0.55 + 0.5 * a) * pow(max(1.0 - lean * lean, 0.0), 1.3) * (0.62 + 0.38 * teeth + 0.25 * wob);
  float rock = smoothstep(0.0, 0.05, min(p.y + max(keel, rim), -p.y)) * smoothstep(1.0, 0.97, abs(x));
  float lit = mix(0.25, 0.8, smoothstep(0.1, -0.25, x + 0.25 * (fract(p.x * 1.7 + b) - 0.5))) * smoothstep(-0.9, -0.1, p.y);
  lit = mix(lit, mix(0.5, 1.0, smoothstep(0.15, -0.35, x + 0.3 * wob)), lawn);
  float leaf = 0.0;
  for (int t = 0; t < 4; t++) {
    float h = hash21(vec2(id, 5.0 + float(t)));
    vec2 q = p - vec2(((b - 0.5) * 0.5 + (float(t) - 1.5) * 0.17 + 0.06 * h) * w, 0.02 - 0.08 * h);
    float tall = 0.22 + 0.3 * h, u = q.y / tall;
    float wide = (1.0 - u) * 0.46 * tall * (0.75 + 0.35 * fract(-u * 3.0)); // tiers of boughs
    float fir = smoothstep(0.0, 0.03, min(wide - abs(q.x), q.y));
    if (h < 0.25) fir = 0.0;
    lit = mix(lit, mix(0.1, 0.75, smoothstep(0.03, -0.03, q.x)), fir);
    leaf = max(leaf, fir);
  }
  float green = max(lawn, leaf);
  return vec3(max(green, rock), green, lit);
}
float fbm(vec2 p) { return vnoise(p) * 0.6 + vnoise(p * 2.1 + 5.0) * 0.4; }
void main() {
  float y = vUv.y;
  vec2 q = vec2(vUv.x * uAspect, y);
  vec3 col = mix(uLowCol, uMidCol, smoothstep(0.0, 0.45, y));
  col = mix(col, uTopCol, smoothstep(0.4, 1.0, y));
  // The sun stands low behind the clouds on the left: a wide warm glow, and haze along the horizon.
  vec2 sun = vec2((vUv.x - 0.06) * 0.95, (y - 0.56) * 1.5);
  col += uGlowCol * (exp(-dot(sun, sun) * 3.2) + 0.45 * exp(-pow((y - 0.4) * 3.6, 2.0))) * smoothstep(1.0, 0.72, y);

  vec3 air = col; // what distant clouds fade toward: never the clouds behind them
  float narrow = mix(1.55, 1.0, smoothstep(0.5, 1.4, uAspect));
  for (int i = -1; i < 6; i++) { // -1 is a faint far layer, 0 and 1 the high banks, 2 to 5 the sea
    float k = max(float(i), 0.0) / 5.0;
    bool sea = i > 1;
    float foot = i < 0 ? 0.68 : i == 0 ? 0.8 : i == 1 ? 0.56 : i == 2 ? 0.27 : i == 3 ? 0.16 : i == 4 ? 0.05 : -0.07;
    float scale = (i < 0 ? 8.0 : i == 0 ? 5.6 : i == 1 ? 4.4 : i == 2 ? 5.6 : i == 3 ? 4.6 : i == 4 ? 3.8 : 3.3) * narrow;
    float seed = float(i) * 3.7 + 1.0;
    if (i == 0 || i == 2) { // islets hang between the layers, the farther ones fainter
      for (int n = 0; n < 4; n++) {
        float id = float(n) + (i == 0 ? 0.0 : 4.0);
        float size = i == 0 ? 34.0 + 26.0 * hash21(vec2(id, 1.0)) : 15.0 + 15.0 * hash21(vec2(id, 1.0));
        vec2 at = vec2((n == 0 ? 0.05 : n == 1 ? 0.3 : n == 2 ? 0.9 : 0.96) * uAspect + 0.06 * (hash21(vec2(id, 7.0)) - 0.5), i == 0 ? 0.62 + 0.2 * hash21(vec2(id, 8.0)) : 0.4 + 0.27 * hash21(vec2(id, 9.0)));
        vec3 s = islet((q + vec2(uPan.x, clamp(uPan.y, -1.0, 1.0) * 0.1) * (i == 0 ? 0.06 : 0.14) - at) * size, id);
        vec3 land = mix(uIslet, uLawn, s.y) * (0.72 + 0.5 * s.z) + uEdge * 0.2 * smoothstep(0.7, 1.0, s.z);
        col = mix(col, mix(land, air, i == 0 ? 0.62 : 0.38), s.x);
      }
    }
    vec2 p = vec2(q.x + uPan.x * mix(0.1, 0.45, k) + uTime * (i < 0 ? 0.0008 : mix(0.0012, 0.005, k)), y - foot + clamp(uPan.y, -1.0, 1.0) * 0.05 * k) * scale;
    p.x += seed * 5.0;
    float rise = sea ? 0.75 : 0.6;
    if (p.y > rise + 1.2 || (!sea && p.y < -1.0)) continue;
    float gap = sea ? -1.0 : 0.3, wide = sea ? 2.5 : 3.9;
    float d = bank(p, seed, gap, wide);
    float a = smoothstep(0.0, sea ? 0.03 : 0.045, d);
    if (sea) a = max(a, smoothstep(0.1, -0.3, p.y)); // haze fills in between the feet
    if (a <= 0.0) continue;
    vec2 to = p + vec2(-0.1, 0.17);
    float toward = bank(to, seed, gap, wide);
    float slope = clamp(0.3 + (d - toward) * 2.1, 0.0, 1.0);
    // Two soft-edged steps with a little of the smooth slope left in: painted, but still vapor.
    float lit = mix(slope, 0.5 * smoothstep(0.2, 0.4, slope) + 0.5 * smoothstep(0.52, 0.72, slope), 0.65);
    // Depth below the crowns: bright tops, shaded bellies.
    float low = smoothstep(rise + 0.5, -0.35, p.y);
    vec3 c = mix(uShade, uLit, mix(0.5, lit, 0.72) * mix(1.0, 0.35, low));
    float nearSun = mix(0.2, 1.0, smoothstep(0.75, 0.05, vUv.x)) * mix(1.0, 0.6, exp(-dot(vUv - vec2(0.55, 0.5), vUv - vec2(0.55, 0.5)) * 9.0)); // and quiet behind the islands
    c = mix(c, uEdge, smoothstep(0.26, 0.03, d) * smoothstep(0.55, 0.95, lit) * smoothstep(0.75, 0.35, low) * nearSun); // warm edges toward the sun
    c = mix(c, air, i < 0 ? 0.68 : mix(0.38, 0.06, k)); // distance
    if (!sea) c = mix(c, air, 0.85 * smoothstep(0.8, 0.9, y)); // the top stays dark behind the name and buttons
    if (sea) c = mix(c, uMist, smoothstep(0.35, -0.4, p.y) * 0.9);
    // Lightning glows inside the cloud nearest the bolt.
    float near = exp(-pow((vUv.x - uFlashX) * 2.2, 2.0)) * smoothstep(0.1, 0.8, y + 0.25);
    c += uFlashColor * uFlash * near * (0.08 + 0.7 * lit);
    col = mix(col, c, a);
  }
  col += uFlashColor * uFlash * 0.05;
  // The bolt leaves a hot patch of cloud at the top of the view.
  vec2 hot = vec2((vUv.x - uFlashX) * uAspect * 2.6, (1.0 - y) * 4.2);
  col += uFlashColor * uFlash * exp(-dot(hot, hot)) * (0.2 + 0.4 * fbm(q * 7.0 + uPan));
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
        uEdge: { value: new Color() },
        uIslet: { value: new Color() },
        uLawn: { value: new Color() },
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
    set('uTopCol', lin(mix(rp.base, rp.overlay, 0.5)), lin(mix(rp.highlightMed, rp.iris, 0.12)));
    set('uMidCol', lin(mix(rp.overlay, mix(rp.iris, rp.pine, 0.5), 0.22), 0.68), lin(mix(mix(rp.iris, rp.rose, 0.4), rp.muted, 0.35)));
    set('uLowCol', lin(mix(rp.highlightHigh, mix(rp.iris, rp.pine, 0.5), 0.26), 0.66), lin(mix(rp.rose, rp.iris, 0.35), 0.8));
    set('uShade', lin(mix(rp.highlightMed, mix(rp.iris, rp.pine, 0.4), 0.14), 0.82), lin(mix(rp.muted, rp.iris, 0.45)));
    set('uLit', lin(mix(rp.muted, rp.rose, 0.3), 0.84), lin(mix(rp.rose, rp.gold, 0.18), 0.92));
    set('uEdge', lin(mix(rp.gold, rp.rose, 0.45), 0.62), lin(mix(rp.gold, rp.text, 0.35), 1.05));
    set('uGlowCol', lin(mix(rp.rose, rp.iris, 0.35), 0.15), lin(mix(rp.gold, rp.rose, 0.35), 0.5));
    set('uMist', lin(mix(rp.highlightMed, mix(rp.iris, rp.pine, 0.3), 0.24), 0.82), lin(mix(rp.iris, rp.rose, 0.4), 0.8));
    set('uLawn', lin(mix(palette.grassWet, rp.muted, 0.3), 0.85), lin(mix(palette.grassWet, rp.iris, 0.35)));
    set('uIslet', lin(mix(rp.overlay, rp.iris, 0.12)), lin(mix(rp.muted, rp.iris, 0.5)));
  }

  setClear(on: boolean, snap: boolean) {
    this.clearGoal = on ? 1 : 0;
    if (snap) this.clear = this.clearGoal;
    this.tint();
  }

  setSize(w: number, h: number) {
    const k = this.isPhone ? 1.6 : 1.5; // CSS pixels per sky pixel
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

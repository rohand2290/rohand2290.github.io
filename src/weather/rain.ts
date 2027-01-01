import {
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
} from 'three';
import { palette } from '../palette';
import type { IslandSpec } from '../content/types';
import { BOB_GLSL, lin, world } from '../scene/lighting';

/**
 * Rain. Every drop has its own distance: far ones are short, thin, slow and dim and fall behind
 * the islands; near ones are long, quick and soft. Splashes read the ground map, so they land on
 * roofs, caps and planks as well as grass, and never in mid-air.
 */
const STREAK_VERT = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform vec2 uRes2;
uniform float uSpeedK;
varying float vA;
varying vec2 vQ;
void main() {
  float near = aSeed.w * aSeed.w; // most drops are far away
  float len = mix(13.0, 58.0, near);
  float width = mix(0.9, 2.6, near);
  float speed = mix(520.0, 1350.0, near) * uSpeedK * (0.9 + 0.2 * aSeed.z);
  // Screen-space streaks in CSS pixels, y pointing down.
  float H = uRes2.y + len * 2.0;
  float W = uRes2.x + H / 6.0;
  float yDown = mod(aSeed.y * H + uTime * speed, H) - len;
  // Slant: 1 unit left for every 6 down.
  float x = aSeed.x * W - (yDown + len) / 6.0;
  vec2 dir = normalize(vec2(-1.0, 6.0));
  vec2 perp = vec2(dir.y, -dir.x);
  vec2 p = vec2(x, yDown) + dir * position.y * len + perp * position.x * width;
  vQ = vec2(position.x * 2.0, position.y + 0.5);
  vA = mix(0.2, 0.3, near) * mix(1.0, 0.7, smoothstep(0.75, 1.0, near));
  // Depth runs from behind the farthest island to in front of the nearest.
  float z = mix(0.12, -0.12, smoothstep(0.0, 0.45, aSeed.w));
  gl_Position = vec4(p.x / uRes2.x * 2.0 - 1.0, 1.0 - p.y / uRes2.y * 2.0, z, 1.0);
}`;

const STREAK_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uFlashColor;
uniform float uFlash;
varying float vA;
varying vec2 vQ;
void main() {
  // Bright at the leading end, trailing off behind it.
  float a = vA * max(1.0 - vQ.x * vQ.x, 0.0) * (0.15 + 0.85 * vQ.y * vQ.y);
  gl_FragColor = vec4(uColor + uFlashColor * uFlash * 1.5, a);
}`;

const SPLASH_VERT = /* glsl */ `
${BOB_GLSL}
attribute vec4 aSeed; // island center x, z, half-size, random
uniform float uTime;
uniform float uRain;
uniform sampler2D uGroundMap;
uniform sampler2D uTrailMap;
uniform vec4 uGroundRect;
varying vec2 vQ;
varying float vLife;
varying float vPool;
float h1(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  float r = aSeed.w * 97.0;
  float t = uTime * (1.7 + h1(r) * 0.8) + h1(r + 1.0) * 10.0;
  float n = floor(t);
  vLife = fract(t);
  vec2 xz = aSeed.xy + (vec2(h1(r + n * 1.37), h1(r + n * 2.11 + 5.0)) * 2.0 - 1.0) * aSeed.z;
  vec2 at = (xz - uGroundRect.xy) * uGroundRect.z;
  float y = texture2D(uGroundMap, at).r;
  vPool = step(0.05, max(texture2D(uGroundMap, at).a, texture2D(uTrailMap, at).g));
  // Nothing underneath, or this drop isn't falling in lighter rain: fold the quad away.
  float on = step(-30.0, y) * step(h1(r + n * 3.7), uRain);
  float size = mix(0.12, 0.42, vLife) * (0.7 + 0.6 * h1(r + 9.0)) * on;
  vQ = position.xy * 2.0;
  vec4 wp = vec4(xz.x, y + 0.03 + islandBob(xz), xz.y, 1.0);
  vec4 v = viewMatrix * wp;
  v.xy += vec2(position.x, position.y * 0.9 + 0.28) * size;
  gl_Position = projectionMatrix * v;
}`;

const SPLASH_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uFlashColor;
uniform float uFlash;
varying vec2 vQ;
varying float vLife;
varying float vPool;
void main() {
  // On water, a thin flattened ring. On land, one small crown of droplets, without a ring.
  vec2 g = vec2(vQ.x, (vQ.y + 0.55) * 1.75);
  float ring = 1.0 - smoothstep(0.0, 0.13, abs(length(g) - 0.3 - 0.5 * vLife));
  float arc = vLife * (1.0 - vLife) * 4.0;
  float drops = 0.0;
  for (int i = 0; i < 3; i++) {
    float s = float(i) - 1.0;
    drops += 1.0 - smoothstep(0.02, 0.1, length(vQ - vec2(s * (0.25 + 0.5 * vLife), -0.5 + arc * (1.15 - 0.35 * abs(s)))));
  }
  float a = mix(min(drops, 1.0) * 0.6, ring * 0.9, vPool) * (1.0 - vLife);
  gl_FragColor = vec4(uColor + uFlashColor * uFlash, a * 0.55);
}`;

function instanced(count: number, seeds: Float32Array) {
  const base = new PlaneGeometry(1, 1);
  const geo = new InstancedBufferGeometry();
  geo.index = base.index;
  geo.setAttribute('position', base.getAttribute('position'));
  geo.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4));
  geo.instanceCount = count;
  return geo;
}

function layer(geo: InstancedBufferGeometry, vertexShader: string, fragmentShader: string, color: string) {
  const mesh = new Mesh(
    geo,
    new ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      // Screen-space y is flipped, which reverses the winding; draw both sides.
      side: DoubleSide,
      uniforms: { ...world, uRes2: { value: new Vector2(1, 1) }, uSpeedK: { value: 1 }, uColor: { value: lin(color, 1.25) } },
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}

export type RainMode = 'storm' | 'drizzle' | 'none';

export class Rain {
  private readonly streaks: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly splashes: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly max: number;
  private readonly maxSplashes: number;
  private mode: RainMode = 'storm';
  private density = 1;
  private reduced = false;

  constructor(isPhone: boolean) {
    this.max = isPhone ? 520 : 1700;
    this.maxSplashes = isPhone ? 160 : 520;
    this.streaks = layer(instanced(this.max, Float32Array.from({ length: this.max * 4 }, Math.random)), STREAK_VERT, STREAK_FRAG, palette.rain);
    this.streaks.renderOrder = 10;
    this.splashes = layer(instanced(0, new Float32Array(this.maxSplashes * 4)), SPLASH_VERT, SPLASH_FRAG, palette.rain);
    this.splashes.renderOrder = 6;
    this.apply();
  }

  get meshes() {
    return [this.streaks, this.splashes];
  }

  /** Shares the splashes out between the islands by area. */
  placeSplashes(islands: IslandSpec[]) {
    const area = islands.reduce((a, s) => a + s.footprint ** 2, 0);
    const seeds = this.splashes.geometry.getAttribute('aSeed') as InstancedBufferAttribute;
    let pick = 0;
    for (let i = 0; i < this.maxSplashes; i++) {
      pick = (pick + 0.61803) % 1;
      let k = pick * area;
      const s = islands.find((s) => (k -= s.footprint ** 2) <= 0) ?? islands[0];
      seeds.setXYZW(i, s.position[0], s.position[2], s.footprint / 2 + 0.8, Math.random());
    }
    seeds.needsUpdate = true;
  }

  setMode(mode: RainMode) {
    this.mode = mode;
    this.apply();
  }

  setReducedMotion(on: boolean) {
    this.reduced = on;
    this.apply();
  }

  /** 0.25–1, lowered automatically when frame time climbs. */
  setDensity(d: number) {
    this.density = d;
    this.apply();
  }

  getDensity() {
    return this.density;
  }

  private apply() {
    const k = this.mode === 'storm' ? 1 : this.mode === 'drizzle' ? 0.4 : 0;
    // Reduced motion keeps a few still streaks, so the weather reads without moving.
    const streaks = this.reduced ? (k ? 105 : 0) : this.max * k * this.density;
    this.streaks.geometry.instanceCount = Math.round(streaks);
    this.streaks.visible = streaks > 0;
    this.streaks.material.uniforms.uSpeedK.value = this.mode === 'drizzle' ? 0.8 : 1;
    const splashes = this.reduced || !k ? 0 : this.maxSplashes * this.density;
    this.splashes.geometry.instanceCount = Math.round(splashes);
    this.splashes.visible = splashes > 0;
  }

  resize(w: number, h: number) {
    this.streaks.material.uniforms.uRes2.value.set(w, h);
  }
}

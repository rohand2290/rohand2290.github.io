import { BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { mix, propColors, rosePine } from '../palette';
import type { IslandSpec } from '../content/types';
import type { LightRig } from '../weather/lights';
import type { IslandRecord } from './islands';
import { BOB_GLSL, lin, NOISE_GLSL, world } from './lighting';
import { boulder, type VoxelBatch } from './voxels';

/**
 * Waterfalls: a stream (props/water.ts) reaches the rim between a few stones, and one continuous
 * sheet that curves over the edge, frays as it falls and ends in drifting mist.
 * The water is a ribbon with `s` running along it in world units, so the flow never seams.
 */

const VERT = /* glsl */ `
${BOB_GLSL}
attribute vec3 aFlow; // across (-1 to 1), distance along, 0 on the island to 1 at the bottom of the fall
attribute vec3 aNormal;
varying vec3 vFlow;
varying vec3 vN;
uniform vec2 uAnchor;
void main() {
  vFlow = aFlow;
  vN = aNormal;
  vec4 wp = vec4(position, 1.0);
  wp.y += islandBob(uAnchor);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const FRAG = /* glsl */ `
uniform float uTime;
uniform float uFlash;
uniform vec3 uFlashColor;
uniform vec3 uKey;
uniform vec3 uSky;
uniform vec3 uKeyDir;
uniform vec3 uDeep;
uniform vec3 uLight;
uniform vec3 uFoam;
uniform float uLip;
varying vec3 vFlow;
varying vec3 vN;
${NOISE_GLSL}
void main() {
  float x = vFlow.x, s = vFlow.y, fall = vFlow.z;
  // Water speeds up as it drops, so the pattern stretches.
  float run = pow(max(s, 0.0), mix(1.0, 0.8, smoothstep(0.0, 0.3, fall)));
  float t = uTime * 2.4;
  float sway = (vnoise(vec2(run * 0.5 - t * 0.4, 7.0)) - 0.5) * 0.35 * fall;
  float strands = vnoise(vec2((x + sway) * 3.2 + 3.0, run * 0.55 - t));
  float threads = vnoise(vec2((x + sway) * mix(9.0, 7.0, fall) + 11.0, run * 0.8 - t * 1.25));
  // Water falls in pulses: rounded clumps that chase each other down.
  float clump = vnoise(vec2(x * 1.7 + 20.0, run * 1.3 - t * 1.1));
  float flow = strands * 0.4 + threads * 0.32 + clump * 0.28;
  float edge = 1.0 - abs(x);
  // Foam: where it breaks over the lip, along both edges, and more of it the farther it falls.
  float over = smoothstep(0.0, 0.26, fall + (threads - 0.5) * 0.09 * smoothstep(0.0, 0.02, fall));
  float foam = smoothstep(0.42, 0.66, flow + over * 0.02 + fall * 0.22 + (1.0 - smoothstep(0.0, 0.5, edge)) * 0.2) * over;
  // On the level it is the stream's own water; it turns pale only as it goes over.
  vec3 col = mix(vec3(0.05, 0.22, 0.25), mix(uDeep, uLight, 0.62 + 0.38 * smoothstep(0.25, 0.65, flow)), over);
  float line = smoothstep(0.78, 0.97, 1.0 - abs(vnoise(vec2(x * 2.4 + 4.0, s * 0.9 - uTime * 1.3)) * 2.0 - 1.0));
  col = mix(col, uFoam, line * 0.55 * (1.0 - over));
  col = mix(col, uFoam, foam * 0.8);
  // A gleam where the sheet bends over the edge, broken by the strands.
  float bend = smoothstep(0.0, 0.004, fall) * (1.0 - smoothstep(0.008, 0.02 + 0.05 * strands, fall));
  col = mix(col, uFoam * 1.15, bend * smoothstep(0.4, 0.68, threads) * 0.6);
  // Rounded: the sheet turns from the light toward its sides.
  col *= mix(1.0, 0.72 + 0.34 * smoothstep(0.0, 0.7, edge), over);
  vec3 light = uSky + uKey * max(dot(normalize(vN), uKeyDir), 0.0) * 0.8 + uFlashColor * uFlash;
  col *= light;
  col += uFoam * pow(flow, 5.0) * 0.25;
  // The sheet tears into strands and then into spray.
  float a = smoothstep(0.0, 0.2, edge + (threads * 0.6 + clump * 0.4 - 0.62) * 0.7 * smoothstep(0.02, 0.4, fall));
  a *= mix(0.94, smoothstep(0.25, 0.75, flow + 0.35 * (1.0 - fall)), smoothstep(0.1, 0.5, fall));
  // Strands part company, then break up into falling drops that thin out to nothing.
  float drops = vnoise(vec2(x * 7.0 + 5.0, run * 1.9 - t * 1.7));
  float torn = smoothstep(0.22, 0.95, fall);
  a *= mix(1.0, smoothstep(torn * 0.62, torn * 0.62 + 0.3, drops * 0.55 + threads * 0.45), torn);
  a *= 1.0 - smoothstep(0.5, 0.95, fall);
  // Up to the lip the ground's own water shows; the sheet takes over where it bends.
  a *= smoothstep(uLip * 0.55, uLip, s);
  gl_FragColor = vec4(col, a * 0.95);
}`;

/** Soft puffs that gather at the foot of a fall and drift off below the island. */
const MIST_VERT = /* glsl */ `
${BOB_GLSL}
attribute vec4 aSeed; // anchor xyz, random
attribute vec3 aDrift; // where it travels over its life, and w = size in aSize
attribute float aSize;
uniform float uTime;
varying vec2 vQ;
varying float vA;
varying float vR;
void main() {
  float r = aSeed.w;
  float life = fract(uTime * (0.1 + 0.06 * r) + r * 7.3);
  vec3 c = aSeed.xyz + aDrift * life + vec3(sin(uTime * 0.6 + r * 20.0) * 0.15, 0.0, cos(uTime * 0.5 + r * 31.0) * 0.15);
  c.y += islandBob(aSeed.xz);
  vQ = position.xy * 2.0;
  vR = r;
  vA = smoothstep(0.0, 0.25, life) * (1.0 - smoothstep(0.45, 1.0, life));
  vec4 v = viewMatrix * vec4(c, 1.0);
  v.xy += position.xy * aSize * (0.6 + life * 0.9);
  gl_Position = projectionMatrix * v;
  // The foot of a fall that is itself out of view would hang there as a stray smudge.
  vA *= smoothstep(0.98, 0.5, (projectionMatrix * viewMatrix * vec4(aSeed.xyz, 1.0)).y);
}`;

const MIST_FRAG = /* glsl */ `
uniform vec3 uFoam;
uniform vec3 uMist;
uniform float uWet;
uniform vec3 uKey;
uniform vec3 uSky;
uniform vec3 uFlashColor;
uniform float uFlash;
uniform float uTime;
varying vec2 vQ;
varying float vA;
varying float vR;
${NOISE_GLSL}
void main() {
  float d = length(vQ);
  float n = vnoise(vQ * 1.6 + vR * 40.0 + uTime * 0.15);
  float a = smoothstep(1.0, 0.1, d + (n - 0.5) * 0.7) * smoothstep(1.0, 0.75, d) * vA; // gone before the quad's own edge
  // Near the clouds' own color, and warmer on the side that faces the sun.
  vec3 col = mix(uFoam, uMist, 0.6) * (uSky * 1.3 + 0.12 + uFlashColor * uFlash);
  col += uKey * uMist * 0.16 * smoothstep(-0.2, 0.9, vQ.y * 0.8 - vQ.x * 0.5);
  // Against the bright clouds of a clear evening it has to be paler and thicker to show at all.
  float storm = smoothstep(0.75, 1.0, uWet);
  col = mix(col * 1.2 + uMist * 0.12, col, storm);
  gl_FragColor = vec4(col, a * mix(0.28, 0.18, storm));
}`;

export interface WaterfallSpec {
  /** World angle in degrees (0 = +x, 90 = +z) where the water spills over the rim. */
  angle: number;
  /** Width of the falling sheet. */
  width?: number;
}

const FALL = 15;
const MIST_PER_FALL = 30;

export class Waterfalls {
  readonly group = new Group();
  private readonly mist: number[] = [];

  constructor(specs: IslandSpec[], islands: Map<string, IslandRecord>, _lights: LightRig, solid: VoxelBatch) {
    for (const spec of specs) {
      const island = islands.get(spec.id);
      for (const wf of spec.waterfalls ?? []) if (island) this.build(island, wf, solid);
    }
    if (this.mist.length) this.buildMist();
  }

  private build(island: IslandRecord, wf: WaterfallSpec, solid: VoxelBatch) {
    const θ = (wf.angle * Math.PI) / 180;
    const w = wf.width ?? 0.9;
    const { edge, mid, lip, out } = island.rimAt(θ);
    const side = new Vector3(-out.z, 0, out.x);

    // Stones flank the stream where it leaves the lawn, just outside the walkable square.
    const spring = mid.clone().lerp(edge, 0.4).setY(island.top.y);
    for (const [s, f, k] of [[-0.62, -0.1, 0.42], [0.6, -0.22, 0.34], [-0.75, 0.45, 0.26], [0.78, 0.4, 0.3]] as const) {
      const p = spring.clone().addScaledVector(side, s * w).addScaledVector(out, f);
      boulder(solid, p.x, p.y, p.z, k * 1.5, s * 9 + f, propColors.stone);
    }

    // The path: along the rim, over the lip, then a falling arc.
    const lift = new Vector3(0, 0.06, 0);
    const over = lip.clone().addScaledVector(out, 0.04).add(lift);
    const pts: { p: Vector3; fall: number }[] = [
      { p: spring.clone().add(lift), fall: 0 },
      { p: mid.clone().add(lift), fall: 0 },
      { p: mid.clone().add(lift).lerp(over, 0.55), fall: 0 },
      { p: over, fall: 0.001 },
    ];
    const N = 44;
    for (let i = 1; i <= N; i++) {
      const u = (i / N) ** 1.6;
      const drop = FALL * (0.55 * u * u + (0.45 * u * u) / (u + 0.05)); // level at the lip, so the sheet bends over it
      pts.push({ p: over.clone().addScaledVector(out, 0.75 * (1 - Math.exp(-u * 9))).add(new Vector3(0, -drop, 0)), fall: u });
    }

    const pos: number[] = [], flow: number[] = [], nor: number[] = [], idx: number[] = [];
    let s = 0, toLip = 0;
    pts.forEach(({ p, fall }, i) => {
      if (i) s += p.distanceTo(pts[i - 1].p);
      if (i === 3) toLip = s;
      const next = pts[Math.min(i + 1, pts.length - 1)].p, prev = pts[Math.max(i - 1, 0)].p;
      const n = new Vector3().crossVectors(next.clone().sub(prev), side).normalize();
      if (n.dot(out) + n.y < 0) n.negate();
      const half = (w / 2) * (fall > 0 ? 0.92 + fall * 1.15 : 0.5 + 0.38 * Math.min(1, s / 1.2));
      const COLS = 8;
      for (let c = 0; c <= COLS; c++) {
        const x = (c / COLS) * 2 - 1;
        // Bowed across, so the sheet has a rounded front.
        const q = p.clone().addScaledVector(side, x * half).addScaledVector(n, 0.12 * (1 - x * x) * Math.min(1, fall * 12));
        pos.push(q.x, q.y, q.z);
        flow.push(x, s, fall);
        const nn = n.clone().addScaledVector(side, x * 0.6).normalize();
        nor.push(nn.x, nn.y, nn.z);
        if (i && c) {
          const a = i * (COLS + 1) + c;
          idx.push(a - COLS - 2, a - COLS - 1, a - 1, a - COLS - 1, a, a - 1);
        }
      }
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('aFlow', new BufferAttribute(new Float32Array(flow), 3));
    g.setAttribute('aNormal', new BufferAttribute(new Float32Array(nor), 3));
    g.setIndex(idx);
    const mesh = new Mesh(
      g,
      new ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          ...world,
          uAnchor: { value: [edge.x, edge.z] },
          uLip: { value: toLip },
          uDeep: { value: lin(propColors.waterDeep) },
          uLight: { value: lin(propColors.waterLight) },
          uFoam: { value: lin(propColors.waterFoam) },
        },
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
      }),
    );
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    this.group.add(mesh);

    // Mist, gathered where the sheet comes apart and wider the lower it hangs.
    for (let i = 0; i < MIST_PER_FALL; i++) {
      const r = (i * 0.61803) % 1, across = (i * 0.37 + 0.13) % 1 - 0.5;
      const a = over.clone().addScaledVector(out, 0.8).addScaledVector(side, across * w * (0.7 + 3.0 * r));
      a.y -= 4.5 + r * 8.0;
      this.mist.push(a.x, a.y, a.z, r, side.x * across * 2 + out.x * 0.3, -1.1, side.z * across * 2 + out.z * 0.3, 2.2 + r * 3.2);
    }
  }

  private buildMist() {
    const n = this.mist.length / 8;
    const base = new PlaneGeometry(1, 1);
    const g = new InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.getAttribute('position'));
    const pick = (from: number, size: number) => {
      const a = new Float32Array(n * size);
      for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) a[i * size + k] = this.mist[i * 8 + from + k];
      return new InstancedBufferAttribute(a, size);
    };
    g.setAttribute('aSeed', pick(0, 4));
    g.setAttribute('aDrift', pick(4, 3));
    g.setAttribute('aSize', pick(7, 1));
    g.instanceCount = n;
    const mesh = new Mesh(
      g,
      new ShaderMaterial({
        vertexShader: MIST_VERT,
        fragmentShader: MIST_FRAG,
        uniforms: { ...world, uFoam: { value: lin(propColors.waterFoam) }, uMist: { value: lin(mix(rosePine.rose, rosePine.text, 0.5)) } },
        transparent: true,
        depthWrite: false,
      }),
    );
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    this.group.add(mesh);
  }
}

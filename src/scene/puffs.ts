import { Color, DynamicDrawUsage, InstancedMesh, Matrix4, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { mix, palette, propColors, rosePine as rp } from '../palette';
import { BOB_GLSL, world } from './lighting';

const POOL = 40;

// Each puff faces the camera. Its matrix holds the place, the width, the height and the opacity.
const VERT = /* glsl */ `
${BOB_GLSL}
varying vec2 vQ;
varying vec3 vTint;
varying float vA;
void main() {
  vec3 c = instanceMatrix[3].xyz;
  c.y += islandBob(c.xz);
  vQ = position.xy * 2.0;
  vTint = pow(instanceColor, vec3(2.2));
  vA = instanceMatrix[2][2];
  vec4 v = viewMatrix * vec4(c, 1.0);
  v.xy += position.xy * vec2(instanceMatrix[0][0], instanceMatrix[1][1]);
  v.z += 0.3; // in front of the grass it was kicked from
  gl_Position = projectionMatrix * v;
}`;

const FRAG = /* glsl */ `
uniform vec3 uKey;
uniform vec3 uSky;
varying vec2 vQ;
varying vec3 vTint;
varying float vA;
void main() {
  float d = length(vQ);
  // Two soft tones: lit from the upper left, like everything else.
  float lit = smoothstep(-0.08, 0.14, vQ.y - vQ.x * 0.6);
  gl_FragColor = vec4(vTint * (uSky * 1.2 + uKey * mix(0.2, 0.68, lit)), smoothstep(0.98, 0.66, d) * vA);
}`;

export type Ground = 'grass' | 'trail' | 'puddle';
const COLORS: Record<Ground, string> = {
  grass: mix(mix(palette.grassTip, rp.gold, 0.2), rp.text, 0.3),
  trail: mix(rp.rose, rp.text, 0.35),
  puddle: propColors.waterFoam,
};

interface Puff {
  p: Vector3;
  v: Vector3;
  size: number;
  /** Height against width: dust hugs the ground, drops are round. */
  flat: number;
  age: number;
  life: number;
}

/** Small round puffs kicked up by running feet and landings. They swell, slow and shrink away. */
export class Puffs {
  readonly mesh: InstancedMesh;
  private readonly puffs: (Puff | null)[] = new Array(POOL).fill(null);
  private next = 0;
  private live = 0;
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly s = new Vector3();

  constructor() {
    this.mesh = new InstancedMesh(new PlaneGeometry(1, 1), new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...world }, transparent: true, depthWrite: false }), POOL);
    this.mesh.renderOrder = 4;
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    const none = new Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < POOL; i++) {
      this.mesh.setMatrixAt(i, none);
      this.mesh.setColorAt(i, new Color(COLORS.grass));
    }
  }

  /** `n` puffs thrown out from a foot at `p`; a landing throws a ring, a stride a couple behind. */
  kick(p: Vector3, ground: Ground, n: number, speed: number, vel: { x: number; z: number }, landed: boolean) {
    const turn = Math.random() * 6.28, water = ground === 'puddle';
    for (let k = 0; k < n; k++) {
      const a = turn + (k / n) * Math.PI * 2, r = speed * (0.75 + 0.5 * Math.random());
      const v = !landed
        ? new Vector3(-vel.x * 0.22 + (Math.random() - 0.5) * 0.7, 0.4 + Math.random() * 0.3, -vel.z * 0.22 + (Math.random() - 0.5) * 0.7)
        : new Vector3(Math.cos(a) * r + vel.x * 0.9, 0.15 + Math.random() * 0.2, Math.sin(a) * r + vel.z * 0.9); // the ring keeps up with the feet
      if (water) v.y += 1.6;
      const i = this.next++ % POOL;
      this.puffs[i] = { p: p.clone().addScaledVector(v, 0.05), v, flat: water ? 1 : 0.7, size: (water ? 0.11 : 0.5) * (0.7 + 0.6 * Math.random()), age: 0, life: (water ? 0.34 : 0.45) + 0.2 * Math.random() };
      this.mesh.setColorAt(i, new Color(COLORS[ground]));
    }
    this.mesh.instanceColor!.needsUpdate = true;
    this.live = 1;
  }

  /** Returns true while any are in the air. */
  update(dt: number): boolean {
    if (!this.live) return false;
    this.live = 0;
    this.puffs.forEach((f, i) => {
      if (!f) return;
      f.age += dt;
      const u = Math.min(1, f.age / f.life);
      if (u >= 1) this.puffs[i] = null;
      else this.live++;
      f.v.multiplyScalar(Math.exp(-dt * 5));
      f.v.y -= dt * 1.2;
      f.p.addScaledVector(f.v, dt);
      const size = f.size * (f.flat < 1 ? 0.5 + 0.9 * Math.sqrt(u) : 1 - 0.6 * u), alpha = (f.flat < 1 ? 0.75 : 0.9) * (1 - u) * Math.min(1, u * 8 + 0.4);
      this.mesh.setMatrixAt(i, this.m.compose(f.p, this.q, this.s.set(size, size * f.flat, u < 1 ? alpha : 0)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    return true;
  }
}

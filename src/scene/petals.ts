import { CircleGeometry, Color, DoubleSide, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { mix, propColors, rosePine as rp } from '../palette';
import { litMaterial } from './lighting';

/** Seconds a petal spends in the air. */
const LIFE = 16;
/** Toward the left of the screen, like the grass and the book's pages. */
const WIND = new Vector3(-1, 0, 0.55).normalize();

/** Petals the wind takes from a blossom tree: they tumble across the lawn, out over the edge, and sink toward the clouds. */
export class Petals {
  readonly mesh: InstancedMesh;
  private readonly seeds: { from: Vector3; at: number; speed: number; sway: number }[] = [];
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly e = new Euler();
  private readonly p = new Vector3();
  private readonly s = new Vector3();
  private placedStill = false;

  /** `crown` is the middle of the flowers, and `spread` how far they reach. */
  constructor(private readonly crown: Vector3, spread: number, count: number) {
    const shape = new CircleGeometry(0.5, 9);
    shape.rotateX(-Math.PI / 2);
    shape.scale(0.27, 1, 0.17);
    const material = litMaterial({ vertexColors: false, glow: 0.3 });
    material.side = DoubleSide;
    this.mesh = new InstancedMesh(shape, material, count);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    const noise = (i: number, k: number) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;
    for (let i = 0; i < count; i++) {
      const a = noise(i, 1) * Math.PI * 2, d = Math.sqrt(noise(i, 2)) * spread;
      // They leave in loose gusts, not in a steady stream.
      const gust = Math.floor(noise(i, 3) * 5) / 5 + 0.09 * noise(i, 4);
      this.seeds.push({ from: new Vector3(Math.cos(a) * d, (noise(i, 5) - 0.6) * spread * 0.8, Math.sin(a) * d), at: gust * LIFE, speed: 0.85 + 0.3 * noise(i, 6), sway: noise(i, 7) });
      this.mesh.setColorAt(i, new Color(mix(propColors.blossom, noise(i, 8) < 0.5 ? rp.text : rp.rose, 0.5 * noise(i, 9))));
    }
  }

  update(t: number, still: boolean): boolean {
    if (still && this.placedStill) return false;
    this.placedStill = still;
    this.seeds.forEach(({ from, at, speed, sway }, i) => {
      const age = ((still ? 6 : t) + at) % LIFE, life = age / LIFE;
      // Loose around the crown, then drawn into one ribbon that lifts, dips and sails out past the edge.
      const go = speed * (0.7 * age + 0.045 * age * age), loose = 1 - 0.62 * Math.min(1, age / 7);
      this.p.copy(this.crown).addScaledVector(from, loose).addScaledVector(WIND, go);
      this.p.y += 1.1 * Math.sin(go * 0.42) - 0.1 * go + 0.18 * Math.sin(age * (0.8 + sway * 0.6) + sway * 6);
      this.p.z += 0.9 * Math.sin(go * 0.3 + 0.6) + 0.2 * Math.sin(age * 0.6 + sway * 9);
      this.e.set(age * (1.1 + sway), sway * 6 + age * 0.4, Math.sin(age * 1.7 + sway * 5));
      const size = Math.min(1, age / 0.6, (1 - life) * 4) * (0.8 + 0.5 * sway);
      this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q.setFromEuler(this.e), this.s.setScalar(Math.max(size, 1e-4))));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    return true;
  }
}

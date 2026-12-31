import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Euler,
  LatheGeometry,
  Matrix4,
  Mesh,
  Quaternion,
  SphereGeometry,
  Vector2,
  Vector3,
  type Material,
  type Object3D,
} from 'three';
import { litMaterial } from './lighting';

/**
 * Smooth, rounded forms for the living things (the character, gulls, the cat), so they stand out
 * from the faceted world. Shapes added to one `Sculpt` become a single mesh with vertex colors.
 */

let material: Material | null = null;

export interface Placement {
  at?: [number, number, number];
  size?: [number, number, number];
  turn?: [number, number, number];
}

/** A surface of revolution around y. `profile` lists [radius, height] from the bottom up. */
export function lathe(profile: [number, number][], sides = 20): BufferGeometry {
  return new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), sides);
}

/** A ball of radius 0.5; `open` leaves a round hole of that angle around the +y pole. */
export function ball(open = 0, sides = 20): BufferGeometry {
  return new SphereGeometry(0.5, sides, Math.ceil(sides * 0.7), 0, Math.PI * 2, open, Math.PI - open);
}

export class Sculpt {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly col: number[] = [];

  add(geometry: BufferGeometry, color: string | ((p: Vector3) => Color), { at = [0, 0, 0], size = [1, 1, 1], turn = [0, 0, 0] }: Placement = {}): this {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    const paint = typeof color === 'string' ? new Color(color) : null;
    const local = new Vector3(), raw = g.getAttribute('position');
    for (let i = 0; i < raw.count; i++) {
      const c = paint ?? (color as (p: Vector3) => Color)(local.fromBufferAttribute(raw, i));
      this.col.push(c.r, c.g, c.b);
    }
    g.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...size)));
    const p = g.getAttribute('position'), n = g.getAttribute('normal');
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    g.dispose();
    return this;
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    return g;
  }

  build(parent: Object3D): Mesh {
    const mesh = new Mesh(this.geometry(), (material ??= litMaterial({ vertexColors: true })));
    parent.add(mesh);
    return mesh;
  }
}

/**
 * One gore of an umbrella: a curved triangle from the tip out to a scalloped hem, `k` of `count`.
 * `inside` flips it to face down, for the lining.
 */
export function gore(k: number, count: number, R: number, H: number, inside = false): BufferGeometry {
  const rows = 7, cols = 5;
  const pos: number[] = [], index: number[] = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const u = i / rows, f = j / cols;
    const sag = Math.sin(Math.PI * f);
    const a = ((k + f) / count) * Math.PI * 2;
    // Cloth is pulled tight at the ribs and hangs slack between them, more so at the hem.
    const r = ((R * Math.sin(u * 1.45)) / Math.sin(1.45)) * (1 - 0.1 * sag * u * u) - (inside ? 0.015 * u : 0);
    const y = (H * (Math.cos(u * 1.45) - Math.cos(1.45))) / (1 - Math.cos(1.45)) - 0.03 * sag * u - (inside ? 0.015 : 0);
    pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
    if (i === rows || j === cols) continue;
    const p = i * (cols + 1) + j, q = p + cols + 1;
    index.push(...(inside ? [p, q, q + 1, p, q + 1, p + 1] : [p, q + 1, q, p, p + 1, q + 1]));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A tapered wing panel lying flat along +z: chord `c0` at the root, `c1` at the tip, swept back. */
export function wingPanel(len: number, c0: number, c1: number, sweep: number, thick: number): BufferGeometry {
  const ring = (z: number, c: number, x: number, t: number) => [
    [x + c / 2, 0, z], [x + c * 0.15, t, z], [x - c / 2, 0, z], [x + c * 0.15, -t * 0.4, z],
  ];
  const a = ring(0, c0, 0, thick), b = ring(len, c1, -sweep, thick * 0.5);
  const pos: number[] = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    pos.push(...a[i], ...b[j], ...a[j], ...a[i], ...b[i], ...b[j]);
  }
  pos.push(...b[0], ...b[2], ...b[1], ...b[0], ...b[3], ...b[2]);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.computeVertexNormals();
  return g;
}

import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DynamicDrawUsage,
  Euler,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import { makeForm, type Form } from './forms';
import { BOB_GLSL, world } from './lighting';

export { islandBobAt, MAX_ISLANDS } from './lighting';

/** Moves a built-in material's vertices with the island float (in world space, after instancing). */
export function withBob<M extends Material>(material: M, key = 'bob'): M {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uIslands = world.uIslands;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${BOB_GLSL}\nvoid main() {`)
      .replace(
        '#include <project_vertex>',
        `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
  mvPosition = modelMatrix * mvPosition;
  mvPosition.y += islandBob(mvPosition.xz);
  mvPosition = viewMatrix * mvPosition;
  gl_Position = projectionMatrix * mvPosition;`,
      );
  };
  material.customProgramCacheKey = () => key;
  return material;
}

/** Base shapes, each one unit across and one tall, centered on the origin, with flat faces. */
export type Shape = 'cube' | 'octagon' | 'taper' | 'cone' | 'blob' | 'crown' | Form;

const FACETED = new Set<Shape>(['octagon', 'taper', 'cone', 'blob', 'crown']);
/** Whether a shape carries its own shading (see forms.ts). */
export const isForm = (s: Shape): s is Form => s !== 'cube' && !FACETED.has(s);

const OCT = 0.5 / Math.cos(Math.PI / 8); // corner radius that puts the flats one unit apart
const geometries: Partial<Record<Shape, BufferGeometry>> = {};

export function shapeGeometry(shape: Shape): BufferGeometry {
  return (geometries[shape] ??= makeGeometry(shape));
}

/** Pushes corners in and out so a ball reads as rock or leaves. Shared corners move together. */
function lumpy(g: BufferGeometry, amount: number): BufferGeometry {
  const p = g.getAttribute('position');
  const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const h = Math.abs(Math.sin(Math.round(v.x * 50) * 12.9 + Math.round(v.y * 50) * 78.2 + Math.round(v.z * 50) * 37.7) * 43758.5) % 1;
    v.multiplyScalar(1 + (h - 0.6) * amount);
    if (v.y < -0.3) v.y = -0.3 + (v.y + 0.3) * 0.3; // sits flat
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

function makeGeometry(shape: Shape): BufferGeometry {
  if (shape === 'cube') return new BoxGeometry(1, 1, 1);
  if (isForm(shape)) return makeForm(shape);
  const g =
    shape === 'octagon' ? new CylinderGeometry(OCT, OCT, 1, 8, 1, false, Math.PI / 8)
    : shape === 'cone' ? new ConeGeometry(OCT, 1, 8, 1, false, Math.PI / 8)
    : shape === 'taper' ? new CylinderGeometry(OCT * 0.6, OCT, 1, 8, 1, false, Math.PI / 8)
    : shape === 'blob' ? lumpy(new IcosahedronGeometry(0.5, 1), 0.3)
    : lumpy(new IcosahedronGeometry(0.5, 2), 0.2);
  const flat = g.index ? g.toNonIndexed() : g;
  flat.computeVertexNormals();
  return flat;
}

const tmpQ = new Quaternion();
const tmpS = new Vector3();
const tmpP = new Vector3();
const X = new Vector3();
const Y = new Vector3();
const Z = new Vector3();
const UP = new Vector3(0, 1, 0);

/** Matrix for a plank lying along a→b. Shared by the bridge builder and the bridge dip. */
export function plankMatrix(a: Vector3, b: Vector3, width: number, thickness: number, out: Matrix4): Matrix4 {
  X.copy(b).sub(a);
  const len = X.length();
  X.normalize();
  Z.crossVectors(X, UP).normalize();
  Y.crossVectors(Z, X).normalize();
  out.makeBasis(X.multiplyScalar(len), Y.multiplyScalar(thickness), Z.multiplyScalar(width));
  tmpP.copy(a).add(b).multiplyScalar(0.5);
  out.setPosition(tmpP);
  return out;
}

/** Matrix for a square-section beam from a to b. Shared by `beam` and the bridge dip. */
export function beamMatrix(a: Vector3, b: Vector3, thickness: number, out: Matrix4): Matrix4 {
  tmpP.copy(a).add(b).multiplyScalar(0.5);
  tmpQ.setFromUnitVectors(UP, Y.copy(b).sub(a).normalize());
  tmpS.set(thickness, a.distanceTo(b), thickness);
  return out.compose(tmpP, tmpQ, tmpS);
}

/** Sets a boulder into the ground: `s` across, turned by `turn`, with about a third of it buried. */
export function boulder(batch: VoxelBatch, x: number, y: number, z: number, s: number, turn: number, color: string, tall = 0.85) {
  const variant = (['rock0', 'rock1', 'rock2'] as const)[Math.abs(Math.floor(turn * 7.3 + s * 31)) % 3];
  const q = new Quaternion().setFromEuler(new Euler(Math.sin(turn * 5) * 0.14, turn, Math.cos(turn * 3) * 0.14));
  batch.of(variant).push(new Matrix4().compose(new Vector3(x, y + s * tall * 0.14, z), q, new Vector3(s * 1.1, s * tall, s)), color);
}

/** Collects boxes for one material, then builds a single InstancedMesh (one draw call). */
export class VoxelBatch {
  readonly matrices: Matrix4[] = [];
  readonly colors: Color[] = [];
  private readonly shapes = new Map<Shape, VoxelBatch>();

  /** Axis-aligned box. (x, y, z) is the box center. Returns its instance index. */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string | Color): number {
    tmpP.set(x, y, z);
    tmpQ.identity();
    tmpS.set(sx, sy, sz);
    return this.push(new Matrix4().compose(tmpP, tmpQ, tmpS), color);
  }

  /** Box whose bottom sits at y (handy for props standing on the grass). */
  standing(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string | Color): number {
    return this.box(x, y + sy / 2, z, sx, sy, sz, color);
  }

  /** A square-section beam from a to b (tree branches, graph edges). */
  beam(a: Vector3, b: Vector3, thickness: number, color: string | Color): number {
    return this.push(beamMatrix(a, b, thickness, new Matrix4()), color);
  }

  /** The batch for another base shape that shares this one's material. */
  of(shape: Shape): VoxelBatch {
    let b = this.shapes.get(shape);
    if (!b) this.shapes.set(shape, (b = new VoxelBatch()));
    return b;
  }

  /** A regular octagonal slab, W across its flats, h tall, bottom at y. */
  octagon(x: number, y: number, z: number, W: number, h: number, color: string | Color) {
    this.of('octagon').standing(x, y, z, W, h, W, color);
  }

  /** An eight-sided cone, W across its base, h tall, bottom at y. */
  cone(x: number, y: number, z: number, W: number, h: number, color: string | Color) {
    this.of('cone').standing(x, y, z, W, h, W, color);
  }

  /** A plank lying along a→b, `width` wide horizontally and `thickness` tall (bridges). */
  plank(a: Vector3, b: Vector3, width: number, thickness: number, color: string | Color): number {
    return this.push(plankMatrix(a, b, width, thickness, new Matrix4()), color);
  }

  push(m: Matrix4, color: string | Color): number {
    this.matrices.push(m);
    this.colors.push(color instanceof Color ? color.clone() : new Color(color));
    return this.matrices.length - 1;
  }

  private buildOne(geometry: BufferGeometry, material: Material, dynamicColor: boolean): InstancedMesh {
    const mesh = new InstancedMesh(geometry, material, Math.max(1, this.matrices.length));
    this.matrices.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, this.colors[i]);
    });
    mesh.count = this.matrices.length;
    if (dynamicColor && mesh.instanceColor) mesh.instanceColor.setUsage(DynamicDrawUsage);
    mesh.computeBoundingSphere();
    return mesh;
  }

  /** One draw call per base shape. `material` gets the shape, since cubes soften their edges. */
  build(material: (shape: Shape) => Material, dynamicColor = false): { cubes: InstancedMesh; group: Group } {
    const group = new Group();
    const cubes = this.buildOne(shapeGeometry('cube'), material('cube'), dynamicColor);
    group.add(cubes);
    for (const [shape, b] of this.shapes) {
      const mesh = b.buildOne(shapeGeometry(shape), material(shape), dynamicColor);
      mesh.name = shape;
      group.add(mesh);
    }
    return { cubes, group };
  }
}

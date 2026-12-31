import { Group, Mesh, type BufferGeometry, type Material } from 'three';
import { litMaterial } from './lighting';
import { ball, lathe } from './sculpt';
import { shapeGeometry } from './voxels';

/** Shared bits for the little animated creatures (gulls, fish, the cat): shaded cubes and balls, one material per color. */

const materials = new Map<string, Material>();

function mat(color: string) {
  let m = materials.get(color);
  if (!m) {
    m = litMaterial({ color, box: true });
    materials.set(color, m);
  }
  return m;
}

/** Adds a box of the given color, centered at (x, y, z) in `parent`'s frame. */
export function part(parent: Group, color: string, x: number, y: number, z: number, sx: number, sy: number, sz: number): Mesh {
  const m = new Mesh(shapeGeometry('cube'), mat(color));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  parent.add(m);
  return m;
}

/** A pivot group at (x, y, z) inside `parent`, for parts that swing (wings, tails, heads). */
export function pivot(parent: Group, x: number, y: number, z: number): Group {
  const g = new Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

const round = ball(0, 16);
/** A soft-sided cone, one unit across and tall. */
const point = lathe([[0.5, -0.5], [0.42, -0.15], [0.2, 0.3], [0, 0.5]], 12);
const smooth = new Map<string, Material>();

/** Like `part`, but an ellipsoid. */
export function blob(parent: Group, color: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, shape: BufferGeometry = round): Mesh {
  let m = smooth.get(color);
  if (!m) smooth.set(color, (m = litMaterial({ color })));
  const mesh = new Mesh(shape, m);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  parent.add(mesh);
  return mesh;
}

/** Like `blob`, but tapering to a point (ears). */
export function spike(parent: Group, color: string, x: number, y: number, z: number, sx: number, sy: number, sz: number): Mesh {
  return blob(parent, color, x, y, z, sx, sy, sz, point);
}

import { BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedMesh, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { mix, palette, propColors, rosePine as rp } from '../palette';
import type { WorldSpec } from '../content/types';
import { NavGrid } from '../world/navGrid';
import type { IslandRecord } from './islands';
import { rng } from './islands';
import { litMaterial } from './lighting';
import { boulder, type VoxelBatch } from './voxels';

/**
 * Grass, flowers and pebbles. They grow in drifts: along the rim, round the foot of things and in
 * a few patches, which leaves open lawn between them. Everything keeps off paths and water.
 */

/** A tuft: seven thin blades fanning from one root, dark at the base. Unit height. */
function tuft(): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.39996, lean = 0.16 + (i % 3) * 0.13, h = 1 - (i % 4) * 0.16;
    const c = Math.cos(a), s = Math.sin(a), w = 0.12;
    const root = 0.09 * (i % 2 ? 1 : 0.4);
    pos.push(c * root - s * w, 0, s * root + c * w, c * root + s * w, 0, s * root - c * w, c * (root + lean), h, s * (root + lean));
    for (let k = 0; k < 3; k++) {
      nor.push(0, 1, 0); // lit like the ground it stands on
      const v = k < 2 ? 0.8 : 1.1;
      col.push(v, v, v);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  return g;
}

export function growFoliage(spec: WorldSpec, islands: Map<string, IslandRecord>, solid: VoxelBatch, isPhone: boolean): Object3D {
  const grid = new NavGrid(spec.islands);
  const spots: { p: Vector3; s: number; c: Color }[] = [];
  const grass = new Color(palette.grassWet), light = new Color(palette.grassTip);
  const q = new Quaternion(), up = new Vector3(0, 1, 0), m = new Matrix4();
  spec.islands.forEach((isl, n) => {
    const r = rng(4001 + n * 97);
    const [x, y, z] = isl.position;
    const half = isl.footprint / 2;
    // Where nothing should grow: paving, lookouts and stepping stones.
    const paths: [number, number, number, number, number][] = [];
    for (const p of isl.props) {
      const [px, pz] = p.at;
      if (p.type === 'path') {
        const pts = p.points as [number, number][];
        for (let i = 0; i < pts.length - 1; i++) paths.push([px + pts[i][0], pz + pts[i][1], px + pts[i + 1][0], pz + pts[i + 1][1], 0.42]);
      }
      if (p.type === 'plaza') {
        const w = (Number(p.w ?? 7) * 0.8) / 2, d = (Number(p.d ?? 5) * 0.8) / 2;
        for (let k = -d; k <= d; k += 0.8) paths.push([px - w, pz + k, px + w, pz + k, 0.5]);
      }
      if (p.type === 'lookout') paths.push([px, pz, px, pz + 3, 1.1]);
    }
    const free = (lx: number, lz: number, pad = 0) => {
      const c = grid.cellAt(isl.id, x + lx, z + lz);
      if (!c || !grid.walkable(c) || grid.isPuddle(isl.id, x + lx, z + lz)) return false;
      return paths.every(([ax, az, bx, bz, w]) => {
        const dx = bx - ax, dz = bz - az;
        const t = Math.max(0, Math.min(1, ((lx - ax) * dx + (lz - az) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(lx - ax - dx * t, lz - az - dz * t) > w + pad;
      });
    };
    const decks = isl.props.filter((p) => p.type === 'lookout').map((p) => p.at);
    const add = (px: number, py: number, pz: number, s: number, k: number) =>
      spots.push({ p: new Vector3(px, py, pz), s, c: grass.clone().lerp(light, k) });

    // The rim: a loose fringe, thickest at the back.
    const island = islands.get(isl.id)!;
    const around = isPhone ? 80 : 210;
    for (let i = 0; i < around; i++) {
      const θ = (i / around) * Math.PI * 2 + r() * 0.05;
      const { edge, mid, lip } = island.rimAt(θ);
      const spills = (isl.waterfalls ?? []).some((wf) => Math.abs(Math.atan2(Math.sin(θ - (wf.angle * Math.PI) / 180), Math.cos(θ - (wf.angle * Math.PI) / 180))) < 0.16);
      if (spills) continue;
      const isBridge = grid.islands.size && mid.y - y < 0.09 && r() < 0.6;
      if (isBridge || r() < 0.25) continue;
      const u = r();
      const p = u < 0.5 ? edge.clone().lerp(mid, u * 2) : mid.clone().lerp(lip, (u - 0.5) * 1.6);
      if (decks.some(([dx, dz]) => Math.abs(p.x - x - dx) < 1.3 && p.z - z > dz - 0.3)) continue;
      add(p.x + (r() - 0.5) * 0.3, p.y - 0.03, p.z + (r() - 0.5) * 0.3, 0.24 + r() * 0.26, r() * 0.8);
    }
    // Drifts on the lawn, seeded beside things that stand on it.
    const seeds: [number, number][] = isl.props.filter((p) => !['puddle', 'path', 'plaza', 'signpost'].includes(p.type)).map((p) => [p.at[0], p.at[1]]);
    for (let i = 0; i < 3; i++) seeds.push([(r() * 2 - 1) * half, (r() * 2 - 1) * half]);
    const total = Math.round(isl.footprint ** 2 * (isPhone ? 1.4 : 3.6));
    for (let i = 0; i < total; i++) {
      const [sx, sz] = seeds[i % seeds.length];
      const a = r() * Math.PI * 2, d = 0.5 + r() * r() * 3.2;
      const lx = sx + Math.cos(a) * d, lz = sz + Math.sin(a) * d;
      if (Math.abs(lx) > half - 0.15 || Math.abs(lz) > half - 0.15 || !free(lx, lz)) continue;
      add(x + lx, y - 0.02, z + lz, (0.15 + r() * 0.2) * (1.15 - d * 0.12), r() * 0.7);
      if (r() < 0.09) {
        // A flower: a dot of color on a stalk.
        const c = [rp.rose, rp.iris, rp.text, rp.gold][Math.floor(r() * 3.3)];
        const h = 0.2 + r() * 0.14;
        solid.standing(x + lx, y, z + lz, 0.03, h, 0.03, propColors.tuft);
        solid.of('blob').standing(x + lx, y + h, z + lz, 0.13, 0.1, 0.13, c);
      }
    }
    // Pebbles, in ones and twos.
    for (let i = 0; i < isl.footprint * 1.4; i++) {
      const lx = (r() * 2 - 1) * (half - 0.4), lz = (r() * 2 - 1) * (half - 0.4);
      if (!free(lx, lz, 0.1)) continue;
      const s = 0.1 + r() * r() * 0.26;
      boulder(solid, x + lx, y, z + lz, s * 1.3, r() * 6, mix(propColors.stone, rp.highlightHigh, r() * 0.7));
    }
    // Rock broken off the underside, hanging in the air below it.
    for (let i = 0; i < 4; i++) {
      const θ = r() * Math.PI * 2, d = half * (0.75 + r() * 0.45), s = 0.35 + r() * 0.75;
      q.setFromAxisAngle(up, r() * 3);
      m.compose(new Vector3(x + Math.cos(θ) * d, y - 3.4 - r() * 2.6, z + Math.sin(θ) * d), q, new Vector3(s, s * 1.3, s * 0.9));
      solid.of(i % 2 ? 'rock1' : 'rock2').push(m.clone(), palette.dirtLit);
    }
  });

  const mesh = new InstancedMesh(tuft(), litMaterial({ vertexColors: true, sway: 'grass' }), spots.length);
  (mesh.material as { side: number }).side = DoubleSide;
  const r = rng(77);
  spots.forEach(({ p, s, c }, i) => {
    q.setFromAxisAngle(up, r() * Math.PI * 2);
    mesh.setMatrixAt(i, m.compose(p, q, new Vector3(s * 1.15, s * 1.3, s * 1.15)));
    mesh.setColorAt(i, c);
  });
  mesh.frustumCulled = false;
  return mesh;
}

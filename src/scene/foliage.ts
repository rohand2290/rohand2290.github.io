import { BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedMesh, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { mix, palette, propColors, rosePine as rp } from '../palette';
import type { IslandSpec, WorldSpec } from '../content/types';
import { GRAPH_EDGES, GRAPH_NODES, propFootprint } from '../world/navGrid';
import { STREAM_HALF, streamCourse } from '../world/streams';
import { toLines, TRAIL_HALF, type Trail } from '../world/trails';
import type { IslandRecord } from './islands';
import { rng } from './islands';
import { litMaterial } from './lighting';
import { boulder, type VoxelBatch } from './voxels';

/**
 * Grass, flowers and pebbles. Short turf covers every lawn, with taller drifts along the rim, round
 * the foot of things and beside the trails. Flowers come in patches of one color. Everything keeps
 * off the trails, paving and water.
 */

/** A clump: broad blades that arch outward from one root, darker at the base and pale at the tip. Unit height. */
function clump(blades: number): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  const put = (x: number, y: number, z: number) => {
    pos.push(x, y, z);
    nor.push(0, 1, 0); // lit like the ground it stands on
    const v = 0.9 + 0.22 * y;
    col.push(v, v, v * (1 - 0.1 * y));
  };
  for (let i = 0; i < blades; i++) {
    const a = i * 2.39996, lean = 0.2 + (i % 3) * 0.17, h = 1 - (i % 4) * 0.14;
    const c = Math.cos(a), s = Math.sin(a), w = 0.1, root = 0.14 * Math.sqrt(i / blades);
    const at = (out: number, y: number, side: number) => put(c * (root + out) - s * side, y, s * (root + out) + c * side);
    const bend = lean * 0.3, mid = h * 0.55;
    at(0, 0, w); at(0, 0, -w); at(bend, mid, w * 0.8);
    at(0, 0, -w); at(bend, mid, -w * 0.8); at(bend, mid, w * 0.8);
    at(bend, mid, w * 0.8); at(bend, mid, -w * 0.8); at(lean, h, 0);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  return g;
}

/** Where on an island nothing may grow, as a test on world x, z. */
function clearing(isl: IslandSpec, trails: Trail[]) {
  const [x, , z] = isl.position;
  const rects: [number, number, number, number][] = [];
  const ponds: [number, number, number][] = [];
  const threads: Trail[] = []; // the Grove's glowing roots
  const streams: { line: Trail; half: number }[] = [];
  for (const p of isl.props) {
    const px = x + p.at[0], pz = z + p.at[1];
    const fp = propFootprint(p);
    if (fp && p.type !== 'shrubs') rects.push([px, pz, fp[0] / 2 - 0.05, fp[1] / 2 - 0.05]);
    if (p.type === 'plaza') rects.push([px, pz, (Number(p.w ?? 7) * 0.8) / 2 + 0.35, (Number(p.d ?? 5) * 0.8) / 2 + 0.35]);
    if (p.type === 'lookout') rects.push([px, pz + 1.5, 1.35, 1.9]);
    if (p.type === 'puddle') ponds.push([px, pz, Number(p.r ?? 1)]);
    if (p.type === 'stream') streams.push({ line: streamCourse(p).map(([sx, sz]) => [px + sx, pz + sz]), half: Number(p.half ?? STREAM_HALF) });
    if (p.type === 'graph-sculpture') threads.push(...GRAPH_EDGES.map(([a, b]): Trail => [a, b].map((k): [number, number] => [px + GRAPH_NODES[k][0], pz + GRAPH_NODES[k][1]])));
    if (p.type === 'graph-sculpture') for (const [nx, nz, s] of GRAPH_NODES) rects.push([px + nx, pz + nz, s * 0.4, s * 0.4]);
  }
  /** Room to spare: below zero is inside something. */
  return (wx: number, wz: number) => {
    let d = Math.min(toLines(trails, wx, wz) - TRAIL_HALF, toLines(threads, wx, wz) - 0.24);
    for (const [rx, rz, hw, hd] of rects) d = Math.min(d, Math.max(Math.abs(wx - rx) - hw, Math.abs(wz - rz) - hd));
    for (const [px, pz, r] of ponds) d = Math.min(d, Math.hypot((wx - px) * 0.85, (wz - pz) * 1.1) - r - 0.3);
    for (const s of streams) d = Math.min(d, toLines([s.line], wx, wz) - s.half - 0.26);
    return d;
  };
}

/** Where rain stands on the lawns: one puddle an island, two on a large one, each with room to spare, as [x, z, radius]. */
export function findDips(spec: WorldSpec, trails: Map<string, Trail[]>): [number, number, number][] {
  return spec.islands.flatMap((isl, n) => {
    const [x, , z] = isl.position, half = isl.footprint / 2, r = rng(77 + n * 31);
    const room = clearing(isl, trails.get(isl.id) ?? []), found: [number, number, number][] = [];
    const want = isl.footprint > 13 ? 2 : 1;
    for (let i = 0; i < 400 && found.length < want; i++) {
      const size = 0.62 + 0.4 * r() * (i < 200 ? 1 : 0.3);
      const px = x + (r() * 2 - 1) * (half - size - 0.5), pz = z + (r() * 2 - 1) * (half - size - 0.5);
      // Toward the front, where nothing stands between them and the camera.
      if (px - x + pz - z < half * 0.1 || room(px, pz) < size + 0.15) continue;
      if (found.some(([qx, qz]) => Math.hypot(px - qx, pz - qz) < half * 0.7)) continue;
      found.push([px, pz, size]);
    }
    return found;
  });
}

export function growFoliage(spec: WorldSpec, islands: Map<string, IslandRecord>, trails: Map<string, Trail[]>, dips: [number, number, number][], solid: VoxelBatch, isPhone: boolean): Object3D {
  const spots: { p: Vector3; s: number; tall: number; c: Color }[] = [];
  const grass = new Color(palette.grassWet), light = new Color(palette.grassTip);
  const q = new Quaternion(), up = new Vector3(0, 1, 0), m = new Matrix4();
  spec.islands.forEach((isl, n) => {
    const r = rng(4001 + n * 97);
    const [x, y, z] = isl.position;
    const half = isl.footprint / 2;
    const room = clearing(isl, trails.get(isl.id) ?? []);
    const decks = isl.props.filter((p) => p.type === 'lookout').map((p) => p.at);
    const add = (px: number, py: number, pz: number, s: number, tall: number, k: number) =>
      spots.push({ p: new Vector3(px, py, pz), s, tall, c: grass.clone().lerp(light, k) });
    // Slow waves of taller and shorter growth, so the lawn has drifts and quiet stretches.
    const ph = [r() * 6, r() * 6, r() * 6];
    const drift = (wx: number, wz: number) => 0.5 + 0.25 * (1.3 * Math.sin(wx * 0.85 + ph[0]) * Math.cos(wz * 0.75 + ph[1]) + Math.sin((wx - wz) * 0.5 + ph[2]));

    // The lawn: a jittered grid, so it covers evenly.
    const step = isPhone ? 0.44 : 0.27;
    for (let gz = -half; gz < half; gz += step) {
      for (let gx = -half; gx < half; gx += step) {
        const wx = x + gx + r() * step, wz = z + gz + r() * step;
        const d = room(wx, wz), k = drift(wx, wz);
        if (d < 0.02 * r() || r() < 0.25 - k * 0.35) continue;
        const edge = Math.max(0, 1 - d / 0.7); // it grows tall where nothing treads
        const tuft = Math.max(0, (k - 0.5) * 2); // short turf, gathering into tall drifts
        const s = 0.12 + 0.06 * r() + 0.24 * tuft * (0.6 + 0.4 * r()) + 0.07 * edge * r();
        add(wx, y - 0.03, wz, s * (isPhone ? 1.3 : 1), 0.8 + 0.3 * r() + 0.25 * tuft, 0.05 + r() * 0.15 + tuft * 0.55);
      }
    }
    // The rim: up the back banks and over the lip, where it hangs a little.
    const island = islands.get(isl.id)!;
    const around = Math.round(isl.footprint * (isPhone ? 20 : 66));
    for (let i = 0; i < around; i++) {
      const f = (i / around) * 40, a = (Math.floor(f) / 40) * Math.PI * 2, b = (Math.floor(f + 1) / 40) * Math.PI * 2;
      const θ = (f / 40) * Math.PI * 2;
      if ((isl.waterfalls ?? []).some((wf) => Math.abs(Math.atan2(Math.sin(θ - (wf.angle * Math.PI) / 180), Math.cos(θ - (wf.angle * Math.PI) / 180))) < 0.12)) continue;
      const A = island.rimAt(a), B = island.rimAt(b), w = f - Math.floor(f);
      const [edge, mid, lip] = (['edge', 'mid', 'lip'] as const).map((k) => A[k].clone().lerp(B[k], w));
      const u = i % 5 < 2 ? 0.88 + 0.16 * r() : Math.pow(r(), 0.75); // two in five spill over the lip
      const p = u < 0.55 ? edge.lerp(mid, u / 0.55) : mid.lerp(lip, (u - 0.55) / 0.45);
      if (room(p.x, p.z) < 0 || decks.some(([dx, dz]) => Math.abs(p.x - x - dx) < 1.3 && p.z - z > dz - 0.3)) continue;
      add(p.x, p.y - 0.04, p.z, (0.2 + r() * 0.17) * (isPhone ? 1.25 : 1), 0.9 + r() * 0.4, r() * 0.6);
    }

    // Flowers: patches of one color beside the trails and the things that stand on the lawn.
    const colors = [rp.rose, rp.iris, rp.text, rp.gold];
    const seeds: [number, number][] = [];
    for (const t of trails.get(isl.id) ?? []) for (let i = 1; i < t.length; i++) seeds.push([(t[i - 1][0] + t[i][0]) / 2, (t[i - 1][1] + t[i][1]) / 2]);
    for (const p of isl.props) if (['tree', 'shrubs', 'bench', 'puddle', 'signpost', 'boulders'].includes(p.type)) seeds.push([x + p.at[0], z + p.at[1]]);
    const beds: [number, number][] = [];
    seeds.forEach(([sx, sz]) => {
      const a = r() * Math.PI * 2, px = sx + Math.cos(a) * 1.1, pz = sz + Math.sin(a) * 1.1;
      if (room(px, pz) < 0.1 || beds.some(([bx, bz]) => Math.hypot(bx - px, bz - pz) < 2.6)) return; // apart, so colors don't mix
      beds.push([px, pz]);
      const c = colors[(beds.length + n) % colors.length];
      for (let k = 0; k < (isPhone ? 5 : 9); k++) {
        const b = r() * Math.PI * 2, d = 0.9 * Math.sqrt(r());
        const fx = px + Math.cos(b) * d, fz = pz + Math.sin(b) * d;
        if (Math.abs(fx - x) > half - 0.1 || Math.abs(fz - z) > half - 0.1 || room(fx, fz) < 0.06 || dips.some(([qx, qz, k]) => Math.hypot(fx - qx, fz - qz) < k + 0.25)) continue;
        const h = 0.2 + r() * 0.16, s = 0.13 + r() * 0.09;
        solid.standing(fx, y, fz, 0.022, h, 0.022, mix(palette.grassWet, palette.grassTip, 0.4));
        solid.of('pad').box(fx, y + h, fz, s, s * 0.5, s, c);
        if (c !== rp.gold) solid.of('pad').box(fx, y + h + s * 0.2, fz, s * 0.42, s * 0.3, s * 0.42, rp.gold); // its heart
      }
    });
    // Pebbles, mostly at the edges of the trails.
    for (let i = 0; i < isl.footprint * 4; i++) {
      const lx = (r() * 2 - 1) * (half - 0.4), lz = (r() * 2 - 1) * (half - 0.4);
      const d = room(x + lx, z + lz);
      if (d < 0 || d > 0.3) continue;
      const s = 0.08 + r() * r() * 0.16;
      boulder(solid, x + lx, y, z + lz, s * 1.3, r() * 6, mix(propColors.stone, rp.highlightHigh, r() * 0.5));
    }
    // Rock broken off the underside, hanging in the air below it.
    for (let i = 0; i < 2; i++) {
      const θ = r() * Math.PI * 2, d = half * (0.35 + r() * 0.4), s = 0.4 + r() * 0.5;
      q.setFromAxisAngle(up, r() * 3);
      m.compose(new Vector3(x + Math.cos(θ) * d, y - 5.2 - r() * 1.8, z + Math.sin(θ) * d), q, new Vector3(s, s * 1.3, s * 0.9));
      solid.of(i % 2 ? 'rock1' : 'rock2').push(m.clone(), palette.dirtLit);
    }
  });

  const mesh = new InstancedMesh(clump(isPhone ? 5 : 6), litMaterial({ vertexColors: true, sway: 'grass' }), spots.length);
  (mesh.material as { side: number }).side = DoubleSide;
  const r = rng(77);
  spots.forEach(({ p, s, tall, c }, i) => {
    q.setFromAxisAngle(up, r() * Math.PI * 2);
    mesh.setMatrixAt(i, m.compose(p, q, new Vector3(s * 1.25, s * 1.25 * tall, s * 1.25)));
    mesh.setColorAt(i, c);
  });
  mesh.frustumCulled = false;
  return mesh;
}

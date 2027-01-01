import { Box3, Vector3 } from 'three';
import { propColors } from '../palette';
import type { IslandSpec } from '../content/types';
import { boulder, type VoxelBatch } from './voxels';
import type { LightRig } from '../weather/lights';
import { buildProp } from './props';
import { buildTerrain, TERRAIN_DEPTH, type RimSection, type TerrainBatch } from './terrain';

export const ISLAND_DEPTH = TERRAIN_DEPTH;

export interface IslandRecord {
  spec: IslandSpec;
  /** World position of the top center. */
  top: Vector3;
  size: number;
  /** Hit box for hover and click picking. */
  bounds: Box3;
  labelAnchor: Vector3;
  /** The rim's shape along a world angle (where waterfalls spill over). */
  rimAt: (θ: number) => RimSection;
}

/** Small deterministic RNG so specks land in the same place on every load. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h;
}

export function buildIsland(
  spec: IslandSpec,
  solid: VoxelBatch,
  emissive: VoxelBatch,
  /** Shaded solids that also bloom (the Grove's mushroom caps). */
  glow: VoxelBatch,
  leaves: VoxelBatch,
  lights: LightRig,
  terrain: TerrainBatch,
  /** World-space angles (atan2(dz, dx)) toward the islands this one bridges to. */
  bridgeAngles: number[] = [],
): IslandRecord {
  const [x, y, z] = spec.position;
  const s = spec.footprint;
  const top = new Vector3(x, y, z);

  // Body: a faceted low-poly chunk of land with an irregular rim and a rocky underside.
  const rand = rng(hash(spec.id));
  const { maxRim, rimPoints, rimAt } = buildTerrain(terrain, { center: top, footprint: s, bridgeAngles, rand });

  // Rocks: a few outcrops round the rim, mostly under the back knolls. Each is one big stone
  // with smaller ones leaning on it.
  const outcrops = 3 + Math.floor(rand() * 2);
  for (let i = 0; i < outcrops; i++) {
    const n = rimPoints.length;
    const at = Math.floor(((i + rand() * 0.7) / outcrops) * n);
    const r = rimPoints[at];
    if (r.knoll < 0.08 && rand() < 0.5) continue;
    const size = 0.75 + rand() * 0.4;
    const turn = rand() * Math.PI * 2;
    // Set where the bank meets the lawn, so the slope runs in behind them.
    const foot = (k: number, up: number) => {
      const { edge, mid } = rimAt((k / n) * Math.PI * 2);
      return edge.lerp(mid, up);
    };
    const p = foot(at, 0.5);
    // None right behind the cottage, where they would seem to sit on its roof.
    if (spec.props.some((q) => q.type === 'cottage' && Math.hypot(p.x - top.x - q.at[0] + 1, p.z - top.z - q.at[1] + 1) < 3)) continue;
    boulder(solid, p.x, p.y - size * 0.2, p.z, size, turn, propColors.stone, 1.05);
    for (const [side, k] of [[1, 0.55], [n - 1, 0.36]] as const) {
      const q = p.clone().lerp(foot((at + side) % n, 0.35), 0.7 + rand() * 0.2);
      boulder(solid, q.x, q.y - size * k * 0.2, q.z, size * k, turn + side, propColors.stone);
    }
  }

  const ctx = { solid, emissive, glow, leaves, lights, islandId: spec.id, origin: top };
  for (const prop of spec.props) buildProp(ctx, prop);

  const half = s / 2 + maxRim;
  return {
    spec,
    top,
    size: s,
    bounds: new Box3(new Vector3(x - half, y - ISLAND_DEPTH, z - half), new Vector3(x + half, y + 6, z + half)),
    labelAnchor: top.clone().add(new Vector3(...spec.label)),
    rimAt,
  };
}

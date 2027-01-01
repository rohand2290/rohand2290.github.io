import type { IslandSpec, WorldSpec } from '../content/types';
import { IslandGraph } from './graph';
import { GRAPH_NODES, NavGrid, propFootprint, type Cell } from './navGrid';
import { findGridPath } from './pathfinding';

/**
 * The worn trails: one from every bridge to the island's main object, found on the same grid the
 * character walks, so they fit both layouts and never run through a prop. `path` props add to them.
 */

export type Trail = [number, number][];

/** Half the width of the trodden ground. */
export const TRAIL_HALF = 0.46;
/** Most straight pieces of trail the ground shader can draw, over all islands. */
export const MAX_TRAILS = 160;

/** What each island's trails lead to: the first of these it has. */
const HEROES = ['lighthouse', 'helix', 'plaza', 'graph-sculpture', 'brick-building'];

/** Where the main object stands on its island, and half its depth. */
function hero(spec: IslandSpec): { x: number; z: number; half: number } | null {
  const p = HEROES.map((t) => spec.props.find((q) => q.type === t)).find(Boolean);
  if (!p) return null;
  if (p.type === 'graph-sculpture') {
    const [x, z, s] = GRAPH_NODES.reduce((a, b) => (b[2] > a[2] ? b : a));
    return { x: p.at[0] + x, z: p.at[1] + z, half: s / 2 };
  }
  return { x: p.at[0], z: p.at[1], half: (propFootprint(p)?.[1] ?? 0) / 2 };
}

/** The ground just in front of the island's main object. */
function doorstep(spec: IslandSpec): [number, number] | null {
  const h = hero(spec);
  return h && [spec.position[0] + h.x, spec.position[2] + h.z + h.half + 0.1];
}

function heroCell(grid: NavGrid, spec: IslandSpec): Cell | null {
  const h = hero(spec);
  if (!h) return null;
  const c = grid.localCell(spec.id, h.x, h.z + h.half + 0.6);
  return c && grid.nearestWalkable(c);
}

/** Every island's trails as lines of world [x, z] points. */
export function findTrails(world: WorldSpec): Map<string, Trail[]> {
  const grid = new NavGrid(world.islands);
  const graph = new IslandGraph(world, grid);
  const out = new Map<string, Trail[]>();
  for (const spec of world.islands) {
    const [cx, , cz] = spec.position;
    const trails: Trail[] = [];
    const goal = heroCell(grid, spec);
    const posts = spec.props.flatMap((p) => { const f = propFootprint(p); return f ? [[cx + p.at[0], cz + p.at[1], f[0] / 2 + TRAIL_HALF + 0.1, f[1] / 2 + TRAIL_HALF + 0.1]] : []; });
    const clear = (a: [number, number], b: [number, number]) => {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2);
      for (let i = 0; i <= n; i++) {
        const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n;
        const c = grid.cellAt(spec.id, x, z);
        if (!c || !grid.walkable(c) || posts.some(([px, pz, hw, hd]) => Math.abs(x - px) < hw && Math.abs(z - pz) < hd)) return false;
      }
      return true;
    };
    for (const end of goal ? graph.endsOn(spec.id) : []) {
      const cells = findGridPath(grid, end.head, goal!);
      if (!cells) continue;
      const pts = [end.head, ...cells].map((c): [number, number] => [grid.center(c).x, grid.center(c).z]);
      // Pull the staircase of cells into long straight runs, then round the corners off.
      const taut: Trail = [pts[0]];
      for (let i = 0; i < pts.length - 1; ) {
        let j = pts.length - 1;
        while (j > i + 1 && !clear(pts[i], pts[j])) j--;
        taut.push(pts[j]);
        i = j;
      }
      const line: Trail = [[end.anchor.x, end.anchor.z], taut[0]];
      for (let i = 1; i < taut.length; i++) {
        const [a, b] = [taut[i - 1], taut[i]];
        if (i > 1) line.push([a[0] + (b[0] - a[0]) * 0.25, a[1] + (b[1] - a[1]) * 0.25]);
        if (i < taut.length - 1) line.push([a[0] + (b[0] - a[0]) * 0.75, a[1] + (b[1] - a[1]) * 0.75]);
        else line.push(b);
      }
      trails.push(line);
    }
    const step = doorstep(spec);
    if (goal && step) trails.push([[grid.center(goal).x, grid.center(goal).z], step]);
    for (const p of spec.props) {
      if (p.type === 'path') trails.push((p.points as Trail).map(([x, z]) => [cx + p.at[0] + x, cz + p.at[1] + z]));
    }
    out.set(spec.id, trails);
  }
  return out;
}

/** All the trails' straight pieces, as [x, z, x, z]. */
export function trailPieces(trails: Map<string, Trail[]>): [number, number, number, number][] {
  return [...trails.values()].flat().flatMap((t) => t.slice(1).map((b, i): [number, number, number, number] => [...t[i], ...b]));
}

/** Distance from a point to the nearest of some lines. */
export function toLines(lines: Trail[], x: number, z: number): number {
  let best = Infinity;
  for (const l of lines) {
    for (let i = 0; i < l.length - 1; i++) {
      const [ax, az] = l[i], dx = l[i + 1][0] - ax, dz = l[i + 1][1] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
  }
  return best;
}

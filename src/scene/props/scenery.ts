import { CatmullRomCurve3, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { mix, palette, propColors, rosePine as rp } from '../../palette';
import type { IslandSpec, PropSpec } from '../../content/types';
import { propFootprint } from '../../world/navGrid';
import type { Trail } from '../../world/trails';
import { boulder, type VoxelBatch } from '../voxels';
import type { PropContext } from './index';

/** Set dressing: the things that give each island its outline and mood but hold no content. */

const at = (p: Vector3, x: number, y: number, z: number) => new Vector3(p.x + x, p.y + y, p.z + z);

/** Repeatable noise from a position, so nothing moves between loads. */
function rand(p: Vector3, salt = 0) {
  let a = Math.imul(Math.round(p.x * 97) ^ Math.round(p.z * 131) ^ (salt * 7919), 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function turned(batch: VoxelBatch, c: Vector3, s: Vector3, turn: Euler, color: string) {
  batch.push(new Matrix4().compose(c, new Quaternion().setFromEuler(turn), s), color);
}

const { pineDark, pineLight, blossom, wood, woodDark, stone } = propColors;

/** A layered pine: a short trunk under soft skirts of needles, each a little lighter than the one below. */
export function pine(ctx: PropContext, p: Vector3, spec: PropSpec) {
  const s = Number(spec.scale ?? 1);
  const r = rand(p);
  const tiers = 5, h = 5.6 * s;
  ctx.solid.of('octagon').standing(p.x, p.y - 0.05, p.z, 0.3 * s, h * 0.35, 0.3 * s, woodDark);
  const lean = (r() - 0.5) * 0.12;
  for (let i = 0; i < tiers; i++) {
    const u = i / (tiers - 1);
    const w = (2.3 - 1.6 * u) * s * (0.94 + r() * 0.12);
    const th = h * (0.34 - 0.04 * u);
    const y = h * (0.12 + 0.6 * u) + th / 2;
    turned(ctx.leaves.of('conic'), at(p, lean * y, y, 0), new Vector3(w, th, w), new Euler(0, r() * 0.8, 0), mix(pineDark, pineLight, u * 0.8 + r() * 0.2));
  }
}

/** A tapering branch along a run of points, `w0` across at the start and `w1` at the end. */
function limb(batch: VoxelBatch, along: Vector3[], w0: number, w1: number, color: string) {
  const up = new Vector3(0, 1, 0);
  const pts = along.length > 2 ? new CatmullRomCurve3(along).getPoints((along.length - 1) * 3) : along;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], w = w0 + ((w1 - w0) * i) / (pts.length - 1);
    const q = new Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize());
    batch.of('log').push(new Matrix4().compose(a.clone().lerp(b, 0.5), q, new Vector3(w, a.distanceTo(b) * 1.04, w)), color);
  }
}

/** The crown of a blossom tree, downwind of its foot, for unit scale: where its petals come from. */
export const BLOSSOM_CROWN = new Vector3(-0.5, 3.1, 0.25);

/** A great blossom tree the wind has shaped: the trunk leans back and sweeps over, and the flowers stream out after it in tiers. */
export function blossomTree(ctx: PropContext, p: Vector3, spec: PropSpec) {
  const s = Number(spec.scale ?? 1);
  const r = rand(p);
  const v = (x: number, y: number, z: number) => at(p, x * s, y * s, z * s);
  const fork = v(0.2, 1.9, -0.15);
  turned(ctx.solid.of('trunk'), p, new Vector3(s, s, s), new Euler(), wood);
  for (const a of [0.2, 1.5, 2.7, 4.0, 5.2]) limb(ctx.solid, [v(0.02, 0.2, 0), v(Math.cos(a) * 0.34, 0.03, Math.sin(a) * 0.34), v(Math.cos(a) * 0.62, -0.08, Math.sin(a) * 0.62)], 0.24 * s, 0.09 * s, wood); // roots
  // Tiers of flowers, largest over the trunk and trailing off to a tip downwind.
  for (const [x, y, z, w] of [
    [0.35, 3.35, -0.35, 2.15], [-0.85, 3.1, 0.3, 1.9], [1.1, 2.75, -0.35, 1.15], [0.3, 2.65, 0.7, 1.45], [-1.85, 2.65, 0.85, 1.4],
    [-0.15, 4.1, -0.25, 1.5], [-1.15, 3.85, 0.1, 1.15], [-2.6, 2.3, 1.3, 0.95], [-3.1, 1.9, 1.7, 0.55],
    [-1.3, 2.35, 0.95, 0.95], [-1.7, 3.15, 0.45, 0.85], [-2.35, 2.75, 0.85, 0.7], [-2.15, 1.95, 1.35, 0.6], [0.8, 3.7, -0.35, 1.0],
  ] as const) {
    limb(ctx.solid, [fork, v(0.2 + (x - 0.2) * 0.45, 2.15 + (y - 2.5) * 0.25, z * 0.4), v(x * 0.85, y - 0.1, z * 0.85)], 0.2 * s, 0.05 * s, wood);
    const pale = Math.min(0.85, Math.max(0, (y - 2.1) * 0.45));
    const low = mix(blossom, rp.love, 0.14), high = mix(rp.rose, rp.text, 0.3);
    turned(ctx.leaves.of('puff'), v(x, y, z), new Vector3(w, w * 0.72, w).multiplyScalar(s * 0.9), new Euler(0, r() * 6, 0), mix(low, high, 0.1 + pale * 0.75));
    // Sprays of petals stand out from it all over, pale on top and deeper below, and break up its outline.
    for (let k = 0, n = Math.round(18 + w * 20); k < n; k++) {
      const up = 1 - (1.8 * (k + 0.5)) / n, a = k * 2.39996 + r(), flat = Math.sqrt(1 - up * up), d = w * 0.485;
      const out = new Vector3(Math.cos(a) * flat, up * 1.2, Math.sin(a) * flat).normalize();
      const size = (0.46 + r() * 0.2) * s;
      const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), out);
      ctx.leaves.of('spray').push(
        new Matrix4().compose(v(x + Math.cos(a) * flat * d, y + up * d * 0.74, z + Math.sin(a) * flat * d), q, new Vector3(size, size, size)),
        mix(low, high, Math.min(1, Math.max(0, pale + 0.12 + up * 0.35 + (r() - 0.5) * 0.2))),
      );
    }
  }
  // Fallen petals, thickest under the crown and strewn downwind.
  for (let i = 0; i < 54; i++) {
    const a = r() * Math.PI * 2, d = 0.3 + r() * 2.1, blown = r() * r() * 2.6;
    const size = 0.8 + r() * 0.6;
    turned(ctx.solid.of('pad'), at(p, (Math.cos(a) * d - blown) * s, 0.03 + r() * 0.1, (Math.sin(a) * d * 0.8 + blown * 0.55) * s), new Vector3(0.11 * size, 0.025, 0.075 * size), new Euler(0, r() * 3, 0), mix(blossom, rp.text, r() * 0.4));
  }
}

/** Low rounded shrubs in a loose clump, some in flower. `bloom` names the flower color. */
export function shrubs(ctx: PropContext, p: Vector3, spec: PropSpec) {
  const s = Number(spec.scale ?? 1);
  const r = rand(p, 21);
  const flower = spec.bloom === 'rose' ? rp.rose : spec.bloom === 'gold' ? rp.gold : rp.iris;
  for (const [x, z, w] of [[0, 0, 1.05], [0.7, 0.2, 0.75], [-0.62, 0.3, 0.68], [0.2, 0.55, 0.5]] as const) {
    const k = w * s;
    turned(ctx.leaves.of('puff'), at(p, x * s, k * 0.26, z * s), new Vector3(k, k * 0.78, k), new Euler(0, r() * 6, 0), mix(mix(palette.grassWet, rp.gold, 0.1), rp.base, 0.12 + r() * 0.14));
    for (let i = 0; i < 6; i++) {
      const a = r() * 6.28, u = 0.35 + r() * 0.5;
      ctx.solid.of('pad').box(p.x + x * s + Math.cos(a) * k * 0.42 * u, p.y + k * (0.26 + 0.37 * Math.sqrt(1 - u * u * 0.8)), p.z + z * s + Math.sin(a) * k * 0.42 * u, 0.075, 0.065, 0.075, flower);
    }
  }
}

/** A slatted park bench facing +z, or turned by `turn`. */
export function bench(ctx: PropContext, p: Vector3, spec: PropSpec) {
  const turn = Number(spec.turn ?? 0);
  const q = new Quaternion().setFromEuler(new Euler(0, turn, 0));
  const put = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string, tilt = 0) => {
    const o = new Vector3(x, 0, z).applyQuaternion(q);
    turned(ctx.solid, at(p, o.x, y, o.z), new Vector3(sx, sy, sz), new Euler(tilt, turn, 0, 'YXZ'), c);
  };
  for (const k of [-1, 0, 1]) put(0, 0.4, k * 0.14, 1.25, 0.05, 0.115, wood);
  for (const k of [0, 1]) put(0, 0.58 + k * 0.17, -0.25 - k * 0.035, 1.25, 0.12, 0.045, wood, -0.2);
  for (const s of [-1, 1]) {
    put(s * 0.5, 0.19, 0.12, 0.07, 0.38, 0.07, woodDark);
    put(s * 0.5, 0.4, -0.24, 0.07, 0.8, 0.07, woodDark, -0.12);
    put(s * 0.5, 0.36, -0.03, 0.06, 0.05, 0.42, woodDark);
  }
}

/** Flat stones set into the trails, with gaps where the ground is paved. They carry on through the streams. */
export function layStones(island: IslandSpec, trails: Trail[], solid: VoxelBatch) {
  const [ix, y, iz] = island.position;
  const r = rand(new Vector3(ix, y, iz), 3);
  const paved = island.props.filter((p) => p.type === 'plaza').map((p) => [ix + p.at[0], iz + p.at[1], Number(p.w ?? 7) * 0.4 + 0.2, Number(p.d ?? 5) * 0.4 + 0.2]);
  const ponds = island.props.filter((p) => p.type === 'puddle').map((p) => [ix + p.at[0], iz + p.at[1], Number(p.r ?? 1) + 0.2]);
  const solidAt = island.props.flatMap((p) => { const f = propFootprint(p); return f ? [[ix + p.at[0], iz + p.at[1], f[0] / 2 + 0.3, f[1] / 2 + 0.3]] : []; });
  const laid: [number, number][] = [];
  for (const line of trails) {
    let along = 0.3;
    for (let i = 0; i < line.length - 1; i++) {
      const [x0, z0] = line[i], [x1, z1] = line[i + 1];
      const len = Math.hypot(x1 - x0, z1 - z0);
      for (; along < len; along += 0.62 + r() * 0.16) {
        const u = along / len, x = x0 + (x1 - x0) * u + (r() - 0.5) * 0.18, z = z0 + (z1 - z0) * u + (r() - 0.5) * 0.18;
        const w = 0.4 + r() * 0.2;
        if (Math.abs(x - ix) > island.footprint / 2 - 0.1 || Math.abs(z - iz) > island.footprint / 2 - 0.1) continue;
        if (laid.some(([a, b]) => Math.hypot(a - x, b - z) < 0.52)) continue; // where trails join
        if ([...paved, ...solidAt].some(([a, b, hw, hd]) => Math.abs(x - a) < hw && Math.abs(z - b) < hd) || ponds.some(([a, b, q]) => Math.hypot(a - x, b - z) < q)) continue;
        laid.push([x, z]);
        turned(solid.of('octagon'), new Vector3(x, y + 0.02, z), new Vector3(w, 0.05, w * (0.75 + r() * 0.2)), new Euler(0, r() * 3, 0), mix(stone, rp.rose, 0.12 + r() * 0.12));
      }
      along -= len;
    }
  }
}

/** A `path` prop only adds a trail (see world/trails.ts); the stones are laid with the others. */
export function path() {}

/** A lamp post with a gold lantern under a little hat. */
export function lampPost(ctx: PropContext, p: Vector3) {
  const { solid, emissive, lights } = ctx;
  solid.octagon(p.x, p.y, p.z, 0.34, 0.12, rp.highlightHigh);
  solid.standing(p.x, p.y, p.z, 0.09, 1.75, 0.09, rp.highlightHigh);
  emissive.octagon(p.x, p.y + 1.78, p.z, 0.24, 0.3, palette.warmLight);
  solid.cone(p.x, p.y + 2.08, p.z, 0.46, 0.22, rp.highlightHigh);
  lights.addLamp(ctx.islandId, at(p, 0.25, 1.5, 0.25), 4, palette.warmLight, 1.9);
  lights.addHalo(ctx.islandId, at(p, 0, 1.92, 0), 2.6, palette.warmLight, 0.16);
}

/** Two or three stacked wooden crates. */
export function crates(ctx: PropContext, p: Vector3) {
  const crate = (x: number, y: number, z: number, s: number, turn: number) => {
    turned(ctx.solid, at(p, x, y + s / 2, z), new Vector3(s, s, s), new Euler(0, turn, 0), wood);
    turned(ctx.solid, at(p, x, y + s * 0.5, z), new Vector3(s * 1.05, s * 0.14, s * 1.05), new Euler(0, turn, 0), woodDark);
  };
  crate(0, 0, 0, 0.6, 0.15);
  crate(0.62, 0, 0.18, 0.46, -0.3);
  crate(0.08, 0.6, 0.02, 0.42, 0.5);
}

// ---------- Arcade ----------

const INVADER = ['..#.....#..', '...#...#...', '..#######..', '.##.###.##.', '###########', '#.#######.#', '#.#.....#.#', '...##.##...'];

/**
 * The Arcade's marquee: a stepped neon sign on two pillars behind the cabinets, with a pixel
 * invader glowing in the middle. It is the island's outline against the sky.
 */
export function marquee(ctx: PropContext, p: Vector3) {
  const { solid, emissive, lights } = ctx;
  const { marqueeBody: body, marqueeFace: face } = propColors;
  for (const s of [-1, 1]) {
    const x = p.x + s * 2.6;
    solid.standing(x, p.y, p.z, 0.72, 0.3, 0.72, rp.highlightHigh);
    solid.standing(x, p.y + 0.3, p.z, 0.5, 3, 0.5, body);
    // A neon tube up the front of each pillar.
    emissive.standing(x, p.y + 0.55, p.z + 0.28, 0.08, 2.5, 0.05, rp.foam);
    solid.standing(x, p.y + 3.3, p.z, 0.66, 0.14, 0.66, rp.highlightHigh);
  }
  // The board steps in toward the top.
  const y = p.y + 2.75;
  solid.standing(p.x, y, p.z + 0.05, 5.4, 1.5, 0.5, body);
  solid.standing(p.x, y + 1.5, p.z + 0.05, 3.6, 0.4, 0.5, body);
  solid.standing(p.x, y + 1.9, p.z + 0.05, 2.0, 0.32, 0.5, body);
  solid.standing(p.x, y + 0.14, p.z + 0.31, 5.05, 1.2, 0.04, face);
  solid.standing(p.x, y + 1.34, p.z + 0.31, 3.3, 0.44, 0.04, face);
  // Neon outline: rose along the steps, foam underneath.
  const tube = (x0: number, x1: number, ty: number, c: string) => emissive.box(p.x + (x0 + x1) / 2, y + ty, p.z + 0.34, Math.abs(x1 - x0), 0.07, 0.06, c);
  tube(-2.7, 2.7, 0.04, rp.foam);
  for (const s of [-1, 1]) {
    tube(s * 1.8, s * 2.7, 1.5, rp.love);
    tube(s * 1.0, s * 1.8, 1.9, rp.love);
    for (const [x, y0, h] of [[2.7, 0.04, 1.46], [1.8, 1.5, 0.4], [1.0, 1.9, 0.32]] as const) {
      emissive.standing(p.x + s * x, y + y0, p.z + 0.34, 0.07, h, 0.06, rp.love);
    }
  }
  tube(-1.0, 1.0, 2.22, rp.love);
  // The invader, and a row of dots marching either side.
  const px = 0.135;
  INVADER.forEach((row, j) => [...row].forEach((c, i) => {
    if (c === '#') emissive.box(p.x + (i - 5) * px, y + 1.42 - j * px, p.z + 0.35, px * 0.92, px * 0.92, 0.05, rp.gold);
  }));
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const i = emissive.box(p.x + s * (1.05 + k * 0.38), y + 0.75, p.z + 0.35, 0.13, 0.13, 0.05, rp.rose);
    lights.addTwinkle(i, rp.rose, k * 3.1 + s);
  }
  lights.addLamp(ctx.islandId, at(p, 0, 2.6, 1.5), 5.2, rp.love, 1.5);
  lights.addHalo(ctx.islandId, at(p, 0, 3.6, 0.6), 7, rp.love, 0.07);
}

/** A checkered plaza, flush with the grass. `w` × `d` tiles, a few of them missing at the edges. */
export function plaza(ctx: PropContext, p: Vector3, spec: PropSpec) {
  const w = Number(spec.w ?? 7), d = Number(spec.d ?? 5), s = 0.8;
  const r = rand(p, 5);
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) {
    const corner = (i === 0 || i === w - 1) && (j === 0 || j === d - 1);
    if (corner || ((i === 0 || i === w - 1 || j === 0 || j === d - 1) && r() < 0.22)) continue;
    ctx.solid.standing(p.x + (i - (w - 1) / 2) * s, p.y - 0.03, p.z + (j - (d - 1) / 2) * s, s * 0.96, 0.065 + r() * 0.015, s * 0.96, (i + j) % 2 ? propColors.tileDark : propColors.tileLight);
  }
}

/** Bulbs strung on a sagging wire between [x, y, z] points relative to `at`. */
export function stringLights(ctx: PropContext, p: Vector3, spec: PropSpec) {
  const pts = (spec.points as [number, number, number][]) ?? [];
  for (const [x, y, z] of (spec.poles as [number, number, number][]) ?? []) {
    ctx.solid.standing(p.x + x, p.y, p.z + z, 0.11, y + 0.1, 0.11, rp.highlightHigh);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const a = at(p, ...pts[i]), b = at(p, ...pts[i + 1]);
    const n = Math.max(4, Math.round(a.distanceTo(b) / 0.62));
    const point = (u: number) => a.clone().lerp(b, u).add(new Vector3(0, -Math.sin(Math.PI * u) * 0.75, 0));
    for (let k = 0; k < n; k++) {
      ctx.solid.beam(point(k / n), point((k + 1) / n), 0.03, rp.highlightHigh);
      if (!k) continue;
      const q = point(k / n);
      const c = k % 3 ? palette.warmLight : rp.rose;
      const idx = ctx.emissive.box(q.x, q.y - 0.1, q.z, 0.12, 0.15, 0.12, c);
      ctx.lights.addTwinkle(idx, c, k * 5.3 + i);
    }
  }
}

/** A drinks machine with a glowing front. */
export function vending(ctx: PropContext, p: Vector3) {
  const { solid, emissive, lights } = ctx;
  solid.standing(p.x, p.y, p.z, 1.05, 2.05, 0.8, propColors.marqueeBody);
  solid.standing(p.x, p.y + 2.05, p.z, 1.13, 0.1, 0.88, rp.highlightHigh);
  solid.standing(p.x - 0.12, p.y + 0.62, p.z + 0.41, 0.68, 1.24, 0.03, rp.base);
  emissive.standing(p.x, p.y + 1.89, p.z + 0.41, 0.9, 0.13, 0.03, rp.rose);
  const cans = [rp.foam, rp.rose, rp.gold, rp.iris];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) emissive.standing(p.x - 0.36 + i * 0.16, p.y + 0.68 + j * 0.28, p.z + 0.43, 0.09, 0.18, 0.03, cans[(i + j * 3) % 4]);
  solid.standing(p.x - 0.12, p.y + 0.2, p.z + 0.41, 0.68, 0.24, 0.03, rp.base);
  emissive.standing(p.x + 0.37, p.y + 1.2, p.z + 0.42, 0.12, 0.2, 0.03, rp.gold);
  lights.addLamp(ctx.islandId, at(p, 0, 1, 0.95), 3, rp.foam, 1.3);
}

// ---------- Lighthouse ----------

/** The keeper's cottage: plaster walls, a steep slate gable, one warm window on each seen side. */
export function cottage(ctx: PropContext, p: Vector3) {
  const { solid, emissive, lights } = ctx;
  const { lighthouseWhite: wall, roof, lighthouseFrame: frame } = propColors;
  const w = 2.2, d = 1.8, h = 1.15;
  solid.standing(p.x, p.y, p.z, w + 0.14, 0.18, d + 0.14, stone);
  solid.standing(p.x, p.y + 0.18, p.z, w, h, d, wall);
  // Gable: slices stepping in along z, with two roof boards laid over them. The ridge runs along x.
  const rise = 0.95, y = p.y + 0.18 + h;
  for (let k = 0; k < 6; k++) solid.standing(p.x, y + (k * rise) / 6, p.z, w, rise / 6, d * (1 - (k + 0.5) / 6), wall);
  for (const s of [-1, 1]) {
    solid.plank(at(p, 0, y - p.y - 0.14, s * (d / 2 + 0.2)), at(p, 0, y - p.y + rise + 0.05, 0), w + 0.34, 0.13, roof);
  }
  solid.box(p.x, y + rise + 0.08, p.z, w + 0.36, 0.12, 0.16, frame);
  // Door and window on the lit face, a window in the gable end.
  solid.standing(p.x - 0.55, p.y + 0.18, p.z + d / 2 + 0.02, 0.44, 0.84, 0.05, frame);
  solid.standing(p.x - 0.55, p.y + 0.18, p.z + d / 2 + 0.04, 0.34, 0.76, 0.05, propColors.lighthouseBand);
  const pane = (x: number, wy: number, z: number, along: 'x' | 'z', ww: number, hh: number) => {
    const [sx, sz] = along === 'x' ? [ww, 0.05] : [0.05, ww];
    const [gx, gz] = along === 'x' ? [0, 0.02] : [0.02, 0];
    solid.box(x, wy, z, sx + (along === 'x' ? 0.12 : 0), hh + 0.12, sz + (along === 'z' ? 0.12 : 0), frame);
    emissive.box(x + gx, wy, z + gz, sx, hh, sz, mix(palette.warmLight, wood, 0.4));
    solid.box(x + gx * 2, wy, z + gz * 2, along === 'x' ? 0.05 : 0.04, hh, along === 'z' ? 0.05 : 0.04, frame);
  };
  pane(p.x + 0.45, p.y + 0.86, p.z + d / 2 + 0.02, 'x', 0.56, 0.44);
  pane(p.x + w / 2 + 0.02, p.y + 0.86, p.z, 'z', 0.5, 0.44);
  // Chimney.
  solid.standing(p.x - 0.65, y + 0.25, p.z - 0.4, 0.3, 1.05, 0.3, stone);
  solid.standing(p.x - 0.65, y + 1.3, p.z - 0.4, 0.38, 0.1, 0.38, frame);
  lights.addSmokeSource(new Vector3(p.x - 0.65, y + 1.5, p.z - 0.4));
  lights.addLamp(ctx.islandId, at(p, 0.45, 0.9, d / 2 + 0.7), 3, palette.warmLight, 1.0);
  lights.addLamp(ctx.islandId, at(p, w / 2 + 0.7, 0.9, 0), 2.6, palette.warmLight, 0.8);
}

/** A timber lookout built out over the island's edge, along +z, with a rail and a hanging lantern. */
export function lookout(ctx: PropContext, p: Vector3) {
  const { solid, emissive, lights } = ctx;
  const w = 1.9, len = 3.0, n = 9;
  for (let k = 0; k < n; k++) solid.box(p.x, p.y + 0.06, p.z + ((k + 0.5) / n) * len, w, 0.09, len / n - 0.05, k % 3 ? wood : mix(wood, woodDark, 0.25));
  for (const s of [-1, 1]) {
    const x = p.x + (s * w) / 2;
    for (const z of [0.7, 1.8, len - 0.08]) solid.standing(x, p.y - 0.1, p.z + z, 0.11, 0.92, 0.11, woodDark);
    solid.box(x, p.y + 0.78, p.z + 1.75, 0.08, 0.07, len - 1.0, wood);
    // Struts down to the cliff.
    solid.beam(at(p, (s * w) / 2, 0, len - 0.3), at(p, (s * w) / 2 - s * 0.2, -1.7, 1.2), 0.12, woodDark);
  }
  solid.box(p.x, p.y + 0.78, p.z + len - 0.08, w, 0.07, 0.08, wood);
  // Lantern on the far corner.
  const lx = p.x + w / 2, lz = p.z + len - 0.08;
  solid.standing(lx, p.y + 0.8, lz, 0.09, 1.1, 0.09, woodDark);
  emissive.octagon(lx, p.y + 1.9, lz, 0.22, 0.26, palette.warmLight);
  solid.cone(lx, p.y + 2.16, lz, 0.4, 0.2, rp.highlightHigh);
  lights.addLamp(ctx.islandId, new Vector3(lx - 0.4, p.y + 1.6, lz - 0.4), 3.6, palette.warmLight, 1.7);
  lights.addHalo(ctx.islandId, new Vector3(lx, p.y + 2.03, lz), 2.4, palette.warmLight, 0.16);
}

/** An upturned rowboat, left on the grass. */
export function rowboat(ctx: PropContext, p: Vector3) {
  const { lighthouseBand: hull, lighthouseWhite: trim } = propColors;
  const yaw = 0.5;
  const along = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  /** A shape laid on its side, its axis pointing along the boat (dir 1) or back (-1). */
  const lay = (shape: 'octagon' | 'taper', dx: number, y: number, len: number, wide: number, tall: number, dir: number, color: string) => {
    const q = new Quaternion().setFromEuler(new Euler(0, yaw, (-dir * Math.PI) / 2, 'YXZ'));
    ctx.solid.of(shape).push(new Matrix4().compose(at(p, 0, y, 0).addScaledVector(along, dx), q, new Vector3(tall, len, wide)), color);
  };
  lay('octagon', 0, 0.08, 0.8, 0.94, 0.8, 1, hull);
  for (const d of [-1, 1]) {
    lay('taper', d * 0.68, 0.08, 0.56, 0.94, 0.8, d, hull);
    lay('taper', d * 1.09, 0.08, 0.26, 0.56, 0.48, d, hull);
  }
  // Pale gunwale on the grass and a keel along the top.
  lay('octagon', 0, 0.05, 1.5, 1.04, 0.12, 1, trim);
  turned(ctx.solid, at(p, 0, 0.49, 0), new Vector3(1.5, 0.08, 0.09), new Euler(0, yaw, 0), trim);
  // Its oar, laid in the grass alongside.
  const oar = at(p, 0, 0.05, 0).add(new Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(0.8));
  ctx.solid.beam(oar.clone().addScaledVector(along, -0.8), oar.clone().addScaledVector(along, 0.6), 0.06, wood);
  turned(ctx.solid, oar.clone().addScaledVector(along, 0.8), new Vector3(0.46, 0.05, 0.17), new Euler(0, yaw, 0), wood);
}

/** Big faceted boulders in a loose group. */
export function boulders(ctx: PropContext, p: Vector3, spec: PropSpec) {
  const s = Number(spec.scale ?? 1);
  const r = rand(p, 11);
  for (const [x, z, k] of [[0, 0, 1.2], [0.85, 0.3, 0.7], [-0.6, 0.6, 0.55], [0.3, 0.85, 0.36]] as const) {
    boulder(ctx.solid, p.x + x * s, p.y, p.z + z * s, k * s * 1.15, r() * 6, mix(stone, rp.highlightHigh, r() * 0.45), 0.95);
  }
}

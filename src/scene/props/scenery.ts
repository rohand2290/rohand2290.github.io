import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { mix, palette, propColors, rosePine as rp } from '../../palette';
import type { PropSpec } from '../../content/types';
import type { VoxelBatch } from '../voxels';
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

/** A layered pine: a short trunk under stacked cones, each tier a little lighter and turned. */
export function pine(ctx: PropContext, p: Vector3, spec: PropSpec) {
  const s = Number(spec.scale ?? 1);
  const r = rand(p);
  const tiers = 5, h = 5.6 * s;
  ctx.solid.of('octagon').standing(p.x, p.y - 0.05, p.z, 0.3 * s, h * 0.35, 0.3 * s, woodDark);
  const lean = (r() - 0.5) * 0.12;
  for (let i = 0; i < tiers; i++) {
    const u = i / (tiers - 1);
    const w = (2.15 - 1.5 * u) * s * (0.94 + r() * 0.12);
    const th = h * 0.36;
    const y = h * (0.12 + 0.58 * u) + th / 2;
    turned(ctx.leaves.of('cone'), at(p, lean * y, y, 0), new Vector3(w, th, w), new Euler(0, r() * 0.8, 0), mix(pineDark, pineLight, u * 0.8 + r() * 0.2));
  }
}

/** A blossom tree: a leaning, forked trunk under a few faceted clouds of flowers. */
export function blossomTree(ctx: PropContext, p: Vector3, spec: PropSpec) {
  const s = Number(spec.scale ?? 1);
  const r = rand(p);
  const fork = at(p, 0.1 * s, 1.5 * s, -0.05 * s);
  ctx.solid.beam(p, fork, 0.26 * s, wood);
  for (const [x, y, z, w] of [
    [-0.85, 2.45, 0.3, 1.35], [0.9, 2.55, 0.05, 1.3], [0, 2.95, -0.5, 1.6], [0.25, 2.35, 0.75, 1.1], [-0.3, 3.35, 0.05, 1.2],
    [0.6, 3.15, -0.1, 1.05], [-0.95, 2.95, -0.35, 0.95], [-0.45, 2.3, 0.85, 0.85], [1.25, 2.95, -0.45, 0.8],
  ] as const) {
    ctx.solid.beam(fork, at(p, x * 0.7 * s, (y - 0.3) * s, z * 0.7 * s), 0.11 * s, wood);
    turned(ctx.leaves.of('crown'), at(p, x * s, y * s, z * s), new Vector3(w, w * 0.72, w).multiplyScalar(s), new Euler(0, r() * 6, 0), mix(blossom, rp.rose, Math.max(0, (y - 2.4) * 0.6)));
  }
  // Fallen petals.
  for (let i = 0; i < 16; i++) {
    const a = r() * Math.PI * 2, d = 0.4 + r() * 1.6;
    turned(ctx.solid, at(p, Math.cos(a) * d * s, 0.02, Math.sin(a) * d * s), new Vector3(0.09, 0.02, 0.06), new Euler(0, r() * 3, 0), blossom);
  }
}

/** Stepping stones along a line of [x, z] points relative to `at`. */
export function path(ctx: PropContext, p: Vector3, spec: PropSpec) {
  const pts = (spec.points as [number, number][]) ?? [];
  const r = rand(p, 3);
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(len / 0.62));
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n;
      const w = 0.42 + r() * 0.14;
      turned(
        ctx.solid.of('octagon'),
        at(p, x0 + (x1 - x0) * u + (r() - 0.5) * 0.14, 0.02, z0 + (z1 - z0) * u + (r() - 0.5) * 0.14),
        new Vector3(w, 0.05, w * (0.75 + r() * 0.2)),
        new Euler(0, r() * 3, 0),
        mix(stone, rp.rose, 0.12 + r() * 0.12),
      );
    }
  }
}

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
  const cans = [rp.foam, rp.rose, rp.gold, rp.iris];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) emissive.standing(p.x - 0.36 + i * 0.16, p.y + 0.7 + j * 0.29, p.z + 0.43, 0.09, 0.18, 0.03, cans[(i + j * 3) % 4]);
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
    turned(ctx.solid.of('blob'), at(p, x * s, k * s * 0.28, z * s), new Vector3(k, k * 0.85, k * 0.9).multiplyScalar(s), new Euler(r(), r() * 3, r()), mix(stone, rp.highlightHigh, r() * 0.6));
  }
}

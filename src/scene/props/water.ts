import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { mix, palette, propColors, rosePine as rp } from '../../palette';
import type { PropSpec } from '../../content/types';
import { STREAM_HALF, streamCourse } from '../../world/streams';
import { boulder } from '../voxels';
import type { PropContext } from './index';

/** Ponds and streams. The ground's own shader draws the water; this adds what grows and lies around it. */

/** Repeatable noise from a position. */
function rand(p: Vector3) {
  let a = Math.imul(Math.round(p.x * 97) ^ Math.round(p.z * 131), 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const { stone, waterFoam } = propColors;
const leaf = mix(mix(rp.pine, rp.gold, 0.36), rp.foam, 0.12), reed = mix(mix(rp.pine, rp.foam, 0.25), rp.gold, 0.14);
const wetStone = mix(stone, rp.highlightMed, 0.35);

/** A clump of bulrushes: thin blades that sway, a few with a dark seed head. */
function reeds(ctx: PropContext, x: number, y: number, z: number, n: number, r: () => number) {
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = 0.05 + r() * 0.24, h = 0.55 + r() * 0.6;
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    const q = new Quaternion().setFromEuler(new Euler(Math.sin(a) * 0.16, r() * 3, -Math.cos(a) * 0.16));
    ctx.leaves.of('cone').push(new Matrix4().compose(new Vector3(px, y + h / 2 - 0.03, pz), q, new Vector3(0.075, h, 0.075)), mix(reed, rp.pine, r() * 0.35));
    if (i % 3 === 0) {
      ctx.solid.standing(px + 0.05, y, pz, 0.022, h * 0.95, 0.022, reed);
      ctx.solid.of('pad').standing(px + 0.05, y + h * 0.86, pz, 0.085, 0.24, 0.085, mix(rp.rose, rp.overlay, 0.66));
    }
  }
}

/** A pond: stones in two loose groups, reeds at the back where they hide nothing, and lily pads. */
export function pond(ctx: PropContext, p: Vector3, spec: PropSpec) {
  const R = Number(spec.r ?? 1);
  ctx.lights.addPuddle(p, R);
  // A few fireflies keep to the reeds.
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4 + p.x, r = R * (0.5 + 0.9 * ((i * 0.618) % 1));
    ctx.lights.addMote(new Vector3(p.x + Math.cos(a) * r, p.y + 0.5 + 0.9 * ((i * 0.37) % 1), p.z + Math.sin(a) * r), 0.1, palette.warmLight, 0.45);
  }
  const r = rand(p);
  // A point on the shore (k = 1) or inside it. The water is a slightly squashed circle (lighting.ts).
  const shore = (a: number, k: number) => ({ x: p.x + (Math.cos(a) * R * k) / 0.85, z: p.z + (Math.sin(a) * R * k) / 1.1 });
  for (const [from, n] of [[2.5 + r() * 0.5, 4], [5.5 + r() * 0.4, 3]] as const) {
    for (let i = 0; i < n; i++) {
      const s = (0.42 - i * 0.075) * (0.85 + r() * 0.3);
      const q = shore(from + i * 0.42 + r() * 0.12, 1.12);
      boulder(ctx.solid, q.x, p.y - 0.03, q.z, s, r() * 6, mix(wetStone, stone, r()));
    }
  }
  for (const [a, n] of [[3.75 + r() * 0.3, 9], [4.45 + r() * 0.3, 6]] as const) {
    const q = shore(a, 1.02);
    reeds(ctx, q.x, p.y, q.z, n, r);
  }
  const pads = R > 0.85 ? 5 : 3;
  const swirl = r() * 6;
  for (let i = 0; i < pads; i++) {
    const q = shore(swirl + i * 0.62 + (i > 2 ? 1.6 : 0), 0.44 + r() * 0.3);
    const w = 0.21 + r() * 0.15;
    ctx.solid.of('drum').standing(q.x, p.y + 0.012, q.z, w, 0.022, w * 0.94, mix(leaf, rp.pine, r() * 0.25));
    if (i !== 1) continue;
    // One in flower: two rings of petals round a gold heart.
    for (let k = 0; k < 9; k++) {
      const a = k * 0.698 + (k > 5 ? 0.35 : 0), d = k > 5 ? 0.03 : 0.065;
      const turn = new Quaternion().setFromEuler(new Euler(0, -a, k > 5 ? 0.9 : 0.45, 'YXZ'));
      ctx.solid.of('pad').push(new Matrix4().compose(new Vector3(q.x + Math.cos(a) * d, p.y + 0.075, q.z + Math.sin(a) * d), turn, new Vector3(0.12, 0.03, 0.06)), k > 5 ? rp.text : rp.rose);
    }
    ctx.solid.of('pad').box(q.x, p.y + 0.1, q.z, 0.05, 0.05, 0.05, rp.gold);
  }
}

/** A stream from `points[0]` to the last point, with stones along both banks and a few standing in it. */
export function stream(ctx: PropContext, p: Vector3, spec: PropSpec) {
  const half = Number(spec.half ?? STREAM_HALF);
  const course = streamCourse(spec).map(([x, z]) => [p.x + x, p.z + z] as [number, number]);
  ctx.lights.addStream(course, half);
  const r = rand(new Vector3(course[0][0], 0, course[0][1]));
  for (let i = 1; i < course.length - 1; i++) {
    const [x, z] = course[i], [nx, nz] = course[i + 1];
    const len = Math.hypot(nx - x, nz - z) || 1;
    const sx = -(nz - z) / len, sz = (nx - x) / len;
    for (const s of [-1, 1]) {
      if (r() < 0.42) continue;
      const d = half + 0.1 + r() * 0.1, u = r();
      const size = 0.15 + r() * r() * 0.26;
      const px = x + (nx - x) * u + sx * s * d, pz = z + (nz - z) * u + sz * s * d;
      boulder(ctx.solid, px, p.y - 0.02, pz, size, r() * 6, mix(wetStone, stone, r()));
      if (r() < 0.45) boulder(ctx.solid, px + size * 0.7, p.y - 0.02, pz + sz * s * 0.1, size * 0.5, r() * 6, wetStone);
    }
    // Now and then one breaks the current.
    if (i % 3 === 1) boulder(ctx.solid, x + sx * half * 0.35, p.y - 0.04, z + sz * half * 0.35, 0.2 + r() * 0.08, r() * 6, mix(wetStone, waterFoam, 0.08));
    if (i % 5 === 2) reeds(ctx, x - sx * (half + 0.12) * Math.sign(sx + sz), p.y, z - sz * (half + 0.12) * Math.sign(sx + sz), 5, r);
  }
}

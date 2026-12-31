import type { PropSpec } from '../content/types';

/** Half the width of a stream's water when its spec doesn't say. */
export const STREAM_HALF = 0.34;

/**
 * A stream prop's course as short straight pieces, in the prop's own frame: the given points joined
 * by a smooth (Catmull-Rom) curve. Shared by the ground shader, the bank stones and the nav grid.
 */
export function streamCourse(spec: PropSpec, step = 0.8): [number, number][] {
  const pts = (spec.points as [number, number][]) ?? [];
  const out: [number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const at = (a: number) =>
        0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t ** 3);
      out.push([at(0), at(1)]);
    }
  }
  if (pts.length) out.push(pts[pts.length - 1]);
  return out;
}

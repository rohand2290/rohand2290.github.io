import { describe, expect, it } from 'vitest';
import worldJson from '../content/islands.json';
import type { WorldSpec } from '../src/content/types';
import { bridgePath } from '../src/world/bridgePath';
import { phoneLayout } from '../src/world/layout';

const wide = worldJson as unknown as WorldSpec;
const tall = phoneLayout(wide);

/** Extent across the screen in the isometric view. */
const width = (w: WorldSpec) => {
  const xs = w.islands.map((i) => (i.position[0] - i.position[2]) / Math.SQRT2);
  return Math.max(...xs) - Math.min(...xs);
};

describe('Phone layout', () => {
  it('is much narrower, so islands are drawn larger', () => {
    expect(width(tall)).toBeLessThan(width(wide) * 0.5);
  });

  it('keeps islands apart, with a real span under every bridge', () => {
    const byId = new Map(tall.islands.map((i) => [i.id, i]));
    for (const a of tall.islands) for (const b of tall.islands) {
      if (a === b) continue;
      const d = Math.hypot(a.position[0] - b.position[0], a.position[2] - b.position[2]);
      expect(d, `${a.id}-${b.id}`).toBeGreaterThan((a.footprint + b.footprint) / 2 + 4);
    }
    for (const br of tall.bridges) {
      const len = bridgePath(br, byId.get(br.from)!, byId.get(br.to)!).length;
      expect(len, `${br.from}-${br.to}`).toBeGreaterThan(4);
      expect(len, `${br.from}-${br.to}`).toBeLessThan(40);
    }
  });

  it('runs no bridge through a third island', () => {
    const byId = new Map(tall.islands.map((i) => [i.id, i]));
    for (const br of tall.bridges) {
      const path = bridgePath(br, byId.get(br.from)!, byId.get(br.to)!);
      for (const i of tall.islands) {
        if (i.id === br.from || i.id === br.to) continue;
        for (let t = 0; t <= 1; t += 0.05) {
          const p = path.point(t);
          const outside = Math.max(Math.abs(p.x - i.position[0]), Math.abs(p.z - i.position[2]));
          expect(outside, `${br.from}-${br.to} over ${i.id}`).toBeGreaterThan(i.footprint / 2 + 1);
        }
      }
    }
  });
});

import { describe, expect, it } from 'vitest';
import world from '../content/islands.json';
import type { WorldSpec } from '../src/content/types';
import { IslandGraph } from '../src/world/graph';
import { phoneLayout } from '../src/world/layout';
import { NavGrid } from '../src/world/navGrid';
import { findTrails, MAX_TRAILS, toLines, trailPieces } from '../src/world/trails';

const wide = world as unknown as WorldSpec;

describe.each([['wide', wide], ['phone', phoneLayout(wide)]] as const)('trails (%s layout)', (_name, spec) => {
  const trails = findTrails(spec);

  it('fit in the ground shader', () => {
    expect(trailPieces(trails).length).toBeLessThanOrEqual(MAX_TRAILS);
  });

  it('start at every bridge, and meet each other', () => {
    const graph = new IslandGraph(spec, new NavGrid(spec.islands));
    for (const island of spec.islands) {
      const lines = trails.get(island.id)!;
      for (const end of graph.endsOn(island.id)) expect(toLines(lines, end.anchor.x, end.anchor.z), `${island.id} bridge`).toBeLessThan(0.01);
      // Every trail touches another one, so none is left on its own.
      for (const line of lines) {
        const others = lines.filter((l) => l !== line);
        if (others.length) expect(Math.min(...line.map(([x, z]) => toLines(others, x, z))), `${island.id} trail`).toBeLessThan(0.6);
      }
    }
  });
});

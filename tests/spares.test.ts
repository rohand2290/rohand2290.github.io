import { describe, expect, it } from 'vitest';
import worldJson from '../content/islands.json';
import worldText from '../content/islands.json?raw';
import { parseMarkdownFile } from '../src/content/frontmatter';
import type { WorldSpec } from '../src/content/types';
import { IslandGraph } from '../src/world/graph';
import { buildInteractables, distanceTo, nearestInteractable, READ_RANGE } from '../src/world/interactables';
import { phoneLayout } from '../src/world/layout';
import { NavGrid } from '../src/world/navGrid';
import { findGridPath } from '../src/world/pathfinding';
import { freeSpares, insertProp, placeProject, projectNote, slug } from '../src/world/spares';
import { findTrails, MAX_TRAILS, toLines, trailPieces } from '../src/world/trails';

const world = worldJson as unknown as WorldSpec;
const HOSTS = ['arcade', 'grove', 'lab'];

/** The world with every spare spot filled. */
function filled(): WorldSpec {
  const w = structuredClone(world);
  for (const island of w.islands) {
    for (let n = 0; freeSpares(island).length; n++) island.props.push(placeProject(island, `new-${n}`));
  }
  return w;
}

describe('Spare spots', () => {
  it('number three each on the Arcade, Grove and Lab', () => {
    for (const id of HOSTS) expect(world.islands.find((i) => i.id === id)!.spares, id).toHaveLength(3);
  });

  it.each([['wide', filled()], ['phone', phoneLayout(filled())]] as const)('can all be filled, walked to and read (%s layout)', (_name, w) => {
    const grid = new NavGrid(w.islands);
    const graph = new IslandGraph(w, grid);
    const things = buildInteractables(w.islands, grid);
    const trails = findTrails(w);
    expect(trailPieces(trails).length).toBeLessThanOrEqual(MAX_TRAILS);
    for (const end of w.islands.flatMap((i) => graph.endsOn(i.id))) {
      for (const it of things.filter((t) => t.island === end.island)) {
        expect(findGridPath(grid, end.head, it.stand), `${it.island}/${it.item}`).not.toBeNull();
        expect(distanceTo(it, grid.center(it.stand)), `${it.island}/${it.item}`).toBeLessThanOrEqual(READ_RANGE);
        expect(nearestInteractable(things, it.island, grid.center(it.stand))?.item, `read at ${it.island}/${it.item}`).toBe(it.item);
      }
    }
    for (const island of w.islands) {
      for (const [x, z] of island.spares ?? []) {
        const at = [island.position[0] + x, island.position[2] + z] as const;
        expect(toLines(trails.get(island.id)!, ...at), `${island.id} ${x},${z} on a trail`).toBeGreaterThan(0.8);
        expect(grid.isPuddle(island.id, ...at), `${island.id} ${x},${z} in water`).toBe(false);
      }
    }
  });

  it('fail clearly when an island is full, or takes no projects', () => {
    const w = filled();
    expect(() => placeProject(w.islands.find((i) => i.id === 'arcade')!, 'x')).toThrow(/Arcade is full: all 3/);
    expect(() => placeProject(w.islands.find((i) => i.id === 'campus')!, 'x')).toThrow(/no spare spots/);
  });
});

describe('A new project', () => {
  const grove = world.islands.find((i) => i.id === 'grove')!;

  it('adds one line to islands.json and changes nothing else', () => {
    const prop = { type: 'mushroom', at: [5.2, 0.7] as [number, number], item: 'x' };
    const next = insertProp(worldText, 'grove', prop);
    const want = structuredClone(world);
    want.islands.find((i) => i.id === 'grove')!.props.unshift(prop);
    expect(JSON.parse(next)).toEqual(want);
    expect(next.split('\n').length).toBe(worldText.split('\n').length + 1);
  });

  it('writes a note the site can read back', () => {
    const a = { title: 'Tiny: a "small" thing', kind: 'Tools', summary: 'It counts, mostly: 1, 2.', repo: 'https://example.com/a,b', body: 'Hello.', stack: 'Rust, wgpu' };
    const item = parseMarkdownFile(projectNote(grove, a, 4), 'x');
    expect(item).toMatchObject({ island: 'grove', title: a.title, eyebrow: 'Grove · Tools', summary: a.summary, order: 4, links: [{ label: 'Repo', href: a.repo }] });
    expect(item.body).toBe('Hello.\n\nStack: Rust, wgpu');
  });

  it('gets a clean address', () => {
    expect(slug('  Café Graph 2.0! ')).toBe('cafe-graph-2-0');
    expect(slug('!!!')).toBe('');
  });
});

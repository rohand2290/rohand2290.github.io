import type { IslandSpec, PropSpec } from '../content/types';

/**
 * The spare spots that `npm run new-project` fills. Islands list theirs as `spares` in
 * content/islands.json. A spot is taken once any prop stands on it, so nothing else keeps count.
 */

/** What a new project looks like on each island. */
const OBJECTS: Record<string, Omit<PropSpec, 'at'>> = {
  arcade: { type: 'arcade-cabinet', screen: 'warm', h: 2.4 },
  grove: { type: 'mushroom', scale: 0.5 },
  lab: { type: 'terminal' },
};

/** How close a prop has to be to a spot, in voxels, for it to count as taken. */
const TAKEN = 1;

export function freeSpares(island: IslandSpec): [number, number][] {
  return (island.spares ?? []).filter(([x, z]) => !island.props.some((p) => p.type !== 'stream' && p.type !== 'path' && Math.hypot(p.at[0] - x, p.at[1] - z) < TAKEN));
}

/** The object for a new project on the island's next free spot. Throws, in plain words, if it can't have one. */
export function placeProject(island: IslandSpec, item: string): PropSpec {
  const object = OBJECTS[island.id];
  if (!object || !island.spares?.length) throw new Error(`${island.name} has no spare spots for projects.`);
  const [at] = freeSpares(island);
  if (!at) {
    throw new Error(`${island.name} is full: all ${island.spares.length} spare spots are taken. Pick another island, or remove a project's object from "props" in content/islands.json.`);
  }
  return { ...object, type: object.type as string, at, item };
}

/** Adds a prop to an island in the text of islands.json, leaving the rest of the file exactly as it was. */
export function insertProp(json: string, island: string, prop: PropSpec): string {
  const start = json.search(new RegExp(`"id":\\s*"${island}"`));
  const props = /"props":\s*\[/g;
  props.lastIndex = Math.max(0, start);
  const m = start < 0 ? null : props.exec(json);
  if (!m) throw new Error(`Couldn't find the props of "${island}" in content/islands.json.`);
  const end = m.index + m[0].length;
  const line = JSON.stringify(prop).replace(/([:,])(?=["\d[-])/g, '$1 ').replace(/^\{/, '{ ').replace(/\}$/, ' }');
  const next = `${json.slice(0, end)}\n        ${line},${json.slice(end)}`;
  JSON.parse(next); // never hand back a broken file
  return next;
}

/** "My Project 2" → "my-project-2": the file name, and the project's address on the site. */
export function slug(title: string): string {
  return title.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export interface ProjectAnswers {
  title: string;
  kind: string;
  summary: string;
  repo: string;
  body: string;
  stack: string;
}

export function projectNote(island: IslandSpec, a: ProjectAnswers, order: number): string {
  const links = a.repo ? `links:\n  - { label: Repo, href: "${a.repo}" }\n` : '';
  const stack = a.stack ? `\n\nStack: ${a.stack}` : '';
  return `---\nisland: ${island.id}\ntitle: ${a.title}\neyebrow: ${island.name} · ${a.kind}\nsummary: ${a.summary}\n${links}order: ${order}\n---\n${a.body}${stack}\n`;
}

// Adds a project: asks for its details, writes its note and puts an object on a free spot.
//   npm run new-project
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const worldFile = `${root}content/islands.json`;
const vite = await createServer({ root, configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, ws: false, watch: null } });
const { freeSpares, insertProp, placeProject, projectNote, slug } = await vite.ssrLoadModule('/src/world/spares.ts');
const { parseMarkdownFile } = await vite.ssrLoadModule('/src/content/frontmatter.ts');
await vite.close();

const rl = createInterface({ input: process.stdin });
const lines = rl[Symbol.asyncIterator]();

/** Asks until the answer passes `check`, which returns what's wrong with it. */
async function ask(question, { fallback = '', check = () => '' } = {}) {
  for (;;) {
    process.stdout.write(`${question}${fallback ? ` [${fallback}]` : ''}: `);
    const { value, done } = await lines.next();
    if (done) throw new Error('\nStopped before the last question. Nothing was written.');
    const answer = value.trim() || fallback;
    const wrong = check(answer);
    if (!wrong) return answer;
    console.log(`  ${wrong}`);
  }
}
const needed = (v) => (v ? '' : 'This one is needed.');

try {
  const json = readFileSync(worldFile, 'utf8');
  const islands = JSON.parse(json).islands.filter((i) => i.spares?.length);
  for (const i of islands) console.log(`  ${i.id.padEnd(8)} ${freeSpares(i).length} of ${i.spares.length} spots free`);
  if (islands.every((i) => !freeSpares(i).length)) throw new Error('Every island is full. Remove a project\'s object from "props" in content/islands.json first.');

  const id = (await ask('Island', { check: (v) => (islands.some((i) => i.id === v.toLowerCase()) ? '' : `Choose one of: ${islands.map((i) => i.id).join(', ')}.`) })).toLowerCase();
  const island = islands.find((i) => i.id === id);
  placeProject(island, 'x'); // a full island stops here, before the other questions

  const folder = `${root}content/${id}/`;
  const title = await ask('Title', {
    check: (v) => needed(v) || (!slug(v) ? 'Use at least one letter or number.' : existsSync(`${folder}${slug(v)}.md`) ? `content/${id}/${slug(v)}.md already exists. Choose another title.` : ''),
  });
  const summary = await ask('One-line summary', { check: needed });
  const kind = await ask('Kind, shown above the title', { fallback: id === 'lab' ? 'Industry' : 'Project' });
  const repo = await ask('Repo link (optional)', { check: (v) => (!v || /^https?:\/\/[^\s"]+$/.test(v) ? '' : 'Start it with https://, or leave it empty.') });
  const stack = await ask('Stack, separated by commas (optional)');
  const body = await ask('What it is and how it works (one paragraph; you can edit it later)', { check: needed });

  const name = slug(title);
  const prop = placeProject(island, name);
  const world = insertProp(json, id, prop);
  const orders = readdirSync(folder).filter((f) => f.endsWith('.md')).map((f) => parseMarkdownFile(readFileSync(folder + f, 'utf8'), f).order);
  const note = `${folder}${name}.md`;
  writeFileSync(note, projectNote(island, { title, kind, summary, repo, stack, body }, Math.max(0, ...orders) + 1), { flag: 'wx' });
  try {
    writeFileSync(worldFile, world);
  } catch (e) {
    rmSync(note); // never leave a note without its object
    throw e;
  }
  console.log(`\nWrote content/${id}/${name}.md and placed ${/^[aeiou]/.test(prop.type) ? 'an' : 'a'} ${prop.type} on ${island.name} at ${prop.at.join(', ')}.`);
  console.log(`See it with "npm run dev", at #${id}/${name}.`);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  rl.close();
}

// Captures the site for before/after comparison.
//   npm run shots -- <label> [shot,shot,...|all] [desktop|phone]
// Name a view to run the two side by side as separate commands, each with fewer pages open.
// Writes shots/<label>/<shot>-{desktop,phone}.jpg and exits 1 on any console error.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const [label = 'latest', only, onlyView] = process.argv.slice(2);
const want = only && only !== 'all' ? only.split(',') : null;
const out = `shots/${label}`;
mkdirSync(out, { recursive: true });

const server = await createServer({ server: { port: 5199, strictPort: false }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
// Real GPU where there is one; headless frame rates still mean nothing.
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });

const VIEWS = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};

/** Fill the screen with one island, UI hidden. `span` is how many world units fit across the short side. */
const closeUp = (id, span, up = 1.5, dx = 0, dz = 0) => async (page) => {
  await page.addStyleTag({ content: '#app{visibility:hidden}' });
  await page.evaluate(([id, span, up, dx, dz]) => {
    const w = window.__world;
    const i = w.islands.get(id);
    const s = Math.min(innerWidth, innerHeight) / span;
    const p = i.top.clone();
    p.y += up;
    p.x += dx;
    p.z += dz;
    w.stopFollowing();
    w.iso.maxScale = 200;
    const r = Math.SQRT1_2, u = 1 / Math.sqrt(6);
    w.iso.animateTo([(p.x - p.z) * r, (-p.x + 2 * p.y - p.z) * u, s], 0);
    w.focusOn?.(innerHeight / 2, true);
  }, [id, span, up, dx, dz]);
};

/** Close on the character standing on open grass, UI hidden. `yaw` turns them from facing the viewer. */
const portrait = (span, yaw = 0) => async (page) => {
  await page.addStyleTag({ content: '#app{visibility:hidden}' });
  await page.evaluate(([span, yaw]) => {
    const w = window.__world, pl = window.__player, c = pl.controller;
    const i = w.islands.get('campus').top;
    c.pos.x = i.x + 5; c.pos.z = i.z + 0.6; c.facing = Math.PI / 4 + yaw;
    const r = Math.SQRT1_2, u = 1 / Math.sqrt(6);
    w.iso.maxScale = 400;
    w.stopFollowing();
    const p = c.pos;
    w.iso.animateTo([(p.x - p.z) * r, (-p.x + 2 * (p.y + 1) - p.z) * u, Math.min(innerWidth, innerHeight) / span], 0);
    w.focusOn?.(innerHeight / 2, true);
  }, [span, yaw]);
};

/** The character under way across open grass, close up; with `jump`, caught around the landing. */
const moving = (run, jump = false) => async (page) => {
  await page.addStyleTag({ content: '#app{visibility:hidden}' });
  await page.evaluate(([run, jump]) => {
    const w = window.__world, pl = window.__player, c = pl.controller;
    const i = w.islands.get('campus').top;
    // The longest clear run toward the left of the screen, as near the front as there is one.
    const open = (x, z) => [-0.3, 0.3].every((o) => [-0.3, 0.3].every((q) => { const k = pl.grid.cellAt('campus', x + o, z + q); return k && pl.grid.walkable(k); }));
    let best = -1;
    for (let x = -8; x <= 8; x += 0.5) for (let z = -8; z <= 8; z += 0.5) {
      let n = 0;
      while (n < 24 && open(i.x + x - n * 0.25, i.z + z + n * 0.25)) n++;
      const score = n + (x + z) * 0.4;
      if (n > 12 && score > best) { best = score; c.pos.x = i.x + x; c.pos.z = i.z + z; }
    }
    c.cell = pl.grid.cellAt('campus', c.pos.x, c.pos.z) ?? c.cell;
    w.iso.maxScale = 400;
    const r = Math.SQRT1_2, u = 1 / Math.sqrt(6), p = c.pos;
    w.iso.animateTo([(p.x - p.z) * r, (-p.x + 2 * (p.y + 1) - p.z) * u, Math.min(innerWidth, innerHeight) / 7], 0);
  }, [run, jump]);
  if (run) await page.keyboard.down('Shift');
  await page.keyboard.down('a');
  if (jump) await page.keyboard.press('Space');
  await page.waitForTimeout(jump ? 330 : 420);
};

const SHOTS = {
  overview: {},
  lab: { hash: '#lab' },
  grove: { act: closeUp('grove', 22) },
  lighthouse: { act: closeUp('lighthouse', 16, 3) },
  // Extras, for judging the rest of the world.
  arcade: { act: closeUp('arcade', 16) },
  campus: { act: closeUp('campus', 16) },
  // Quire's reading desk.
  deskclose: { act: closeUp('arcade', 6.5, 1.6, -4.6, 0.9) },
  labclose: { act: closeUp('lab', 17) },
  prompt: {
    act: async (page, view) => {
      if (view === 'phone') return void (await page.evaluate(() => window.__player.walkTo(window.__player.sign('campus').stand)));
      await page.evaluate(() => window.__player.walkTo(window.__player.sign('campus').stand));
      await page.waitForTimeout(3500);
    },
  },
  flash: { act: async (page) => page.evaluate(() => (window.__strike(), new Promise((r) => setTimeout(r, 160)))), settle: 0 },
  clear: { act: async (page) => (await page.locator('#weather-toggle').click(), page.locator('#weather-toggle').click()) },
  panel: { hash: '#lab/roche' },
  note: { hash: '#grove' },
  // Water up close: Campus's pond and fall, and the whole drop of the Grove's.
  pondclose: { act: closeUp('campus', 11, -0.5) },
  fallclose: { act: closeUp('grove', 17, -6) },
  // The same view as pondclose, four frames a fifth of a second apart, to judge motion.
  flow: { act: closeUp('campus', 7, -2.5), frames: 4 },
  // Mushrooms, lighthouse and rocks up close.
  shroomclose: { act: closeUp('grove', 11, 1.5) },
  towerclose: { act: closeUp('lighthouse', 10, 4) },
  // The character and creatures up close.
  hero: { act: portrait(5) },
  heroside: { act: portrait(5, Math.PI / 2) },
  heroback: { act: portrait(5, Math.PI) },
  // Frames in motion: a run and a jump across Campus's front lawn, and the Grove's motes.
  run: { act: moving(true), frames: 4, gap: 90, settle: 0 },
  walk: { act: moving(false), frames: 4, gap: 140, settle: 0 },
  land: { act: moving(false, true), frames: 5, gap: 70, settle: 0 },
  motes: { act: closeUp('grove', 7, 2) },
  gullclear: { act: async (page) => {
    for (let i = 0; i < 2; i++) await page.locator('#weather-toggle').click();
    await closeUp('lighthouse', 14, 6)(page);
  } },
  gulls: { act: closeUp('lighthouse', 11, 7.5) },
  resume: { path: 'resume/', static: true },
};

const errors = [];
const jobs = Object.entries(VIEWS).filter(([view]) => !onlyView || view === onlyView).flatMap(([view, opts]) =>
  Object.entries(SHOTS)
    .filter(([name]) => !want || want.includes(name))
    .map(([name, shot]) => ({ view, opts, name, shot })),
);

async function capture({ view, opts, name, shot }) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  const report = (text) => errors.push(`${name}-${view}: ${text}`);
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && report(`${m.text()} ${m.location().url}`));
  page.on('pageerror', (e) => report(e.message));
  // Pages share the GPU here, so slow frames say nothing about the site: keep full quality.
  await page.addInitScript(() => (window.__fullQuality = true));
  await page.goto(base + (shot.path ?? '') + (shot.hash ?? ''));
  if (!shot.static) {
    await page.waitForFunction(() => window.__world && document.querySelector('#world.ready') && !document.querySelector('#loading'), null, { timeout: 30000 });
    await page.waitForTimeout(1500);
  }
  await shot.act?.(page, view);
  await page.waitForTimeout(shot.settle ?? 1000);
  for (let i = 0; i < (shot.frames ?? 1); i++) {
    if (i) await page.waitForTimeout(shot.gap ?? 200);
    await page.screenshot({ path: `${out}/${name}${shot.frames ? i + 1 : ''}-${view}.jpg`, quality: 90, type: 'jpeg' });
  }
  await ctx.close();
}

// A few pages at a time: quick, without starving any one of frames.
await Promise.all(Array.from({ length: onlyView ? 5 : 8 }, async () => {
  while (jobs.length) await capture(jobs.shift());
}));
await browser.close();
await server.close();
if (errors.length) {
  console.log([...new Set(errors)].join('\n'));
  process.exit(1);
}
console.log(`shots saved to ${out}, no console errors`);
process.exit(0);

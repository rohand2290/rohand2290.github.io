// Renders the pictures on the resume page and in the notes from the real world: node scripts/banner.mjs
// Needs cwebp. Run it again after the islands change.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 5198, strictPort: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1800, height: 640 } });
await page.addInitScript(() => (window.__fullQuality = true));
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction(() => window.__world && document.querySelector('#world.ready') && !document.querySelector('#loading'));
for (let i = 0; i < 2; i++) await page.locator('#weather-toggle').click();
await page.addStyleTag({ content: '#app{visibility:hidden}' });
await page.evaluate(() => {
  const w = window.__world;
  w.stopFollowing();
  w.iso.maxScale = 200;
  w.iso.animateTo([w.iso.cx, w.iso.cy - 3, 10.5], 0);
  w.focusOn?.(innerHeight / 2, true);
});
await page.waitForTimeout(4000);
await page.screenshot({ path: 'shots/banner.png' });
await page.close();

// The picture at the top of each island's notes, in the storm the visitor arrives in.
const ids = ['campus', 'lab', 'grove', 'arcade', 'lighthouse'];
await Promise.all(ids.map(async (id) => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 520 } });
  await p.addInitScript(() => (window.__fullQuality = true));
  await p.goto(server.resolvedUrls.local[0]);
  await p.waitForFunction(() => window.__world && document.querySelector('#world.ready') && !document.querySelector('#loading'));
  await p.addStyleTag({ content: '#app{visibility:hidden}' });
  await p.evaluate((id) => {
    const w = window.__world, i = w.islands.get(id), t = i.top;
    const up = id === 'lighthouse' ? 2.9 : id === 'campus' ? 1.4 : 2.3; // the tall things keep their heads
    w.stopFollowing();
    w.iso.maxScale = 200;
    w.iso.animateTo([(t.x - t.z) * Math.SQRT1_2, (-t.x + 2 * (t.y + up) - t.z) / Math.sqrt(6), 570 / i.size], 0);
    w.focusOn?.(innerHeight / 2, true);
  }, id);
  await p.waitForTimeout(3000);
  await p.screenshot({ path: `shots/note-${id}.png` });
}));
await browser.close();
await server.close();
mkdirSync('public/notes', { recursive: true });
for (const [from, to] of [['banner', 'islands'], ...ids.map((id) => [`note-${id}`, `notes/${id}`])]) {
  execFileSync('cwebp', ['-quiet', '-q', '80', `shots/${from}.png`, '-o', `public/${to}.webp`]);
  rmSync(`shots/${from}.png`);
}
process.exit(0);

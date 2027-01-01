// Walks to Quire's desk, reads it with E, and closes it again: node scripts/check-quire.mjs
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 5399, strictPort: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
async function run(name, opts) {
  const page = await (await browser.newContext(opts)).newPage();
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(`${name}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => window.__player && document.querySelector('#world.ready'), null, { timeout: 30000 });
  const there = await page.evaluate(() => {
    const p = window.__player, desk = p.things.find((t) => t.item === 'quire');
    const c = p.grid.center(desk.stand);
    p.controller.cell = desk.stand; Object.assign(p.controller.pos, { x: c.x, y: c.y, z: c.z });
    return desk.island;
  });
  await page.waitForTimeout(300);
  await page.keyboard.press('e');
  await page.waitForTimeout(900);
  const open = await page.evaluate(() => [location.hash, document.querySelector('#note-title')?.textContent]);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  const after = await page.evaluate(() => location.hash);
  console.log(name, { there, open, after });
}
await Promise.all([run('desktop', { viewport: { width: 1440, height: 900 } }), run('reduced', { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })]);
console.log(errors.length ? errors.join('\n') : 'no console errors');
await browser.close();
await server.close();
process.exit(0);

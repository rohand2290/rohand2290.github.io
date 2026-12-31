// Renders the picture at the top of the resume page from the real world: node scripts/banner.mjs
// Needs cwebp. Run it again after the islands change.
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 5198, strictPort: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1800, height: 640 } });
await page.addInitScript(() => (window.__fullQuality = true));
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction(() => window.__world && document.querySelector('#world.ready'));
for (let i = 0; i < 2; i++) await page.locator('#weather-toggle').click();
await page.addStyleTag({ content: '#app{visibility:hidden}' });
await page.evaluate(() => {
  const w = window.__world;
  w.stopFollowing();
  w.iso.maxScale = 200;
  w.iso.animateTo([w.iso.cx, w.iso.cy + 1, 11.5], 0);
  w.focusOn?.(innerHeight / 2, true);
});
await page.waitForTimeout(4000);
await page.screenshot({ path: 'shots/banner.png' });
await browser.close();
await server.close();
execFileSync('cwebp', ['-quiet', '-q', '82', 'shots/banner.png', '-o', 'public/islands.webp']);
rmSync('shots/banner.png');
process.exit(0);

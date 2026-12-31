// Captures a short walk as six cropped frames in one image, for judging motion.
//   node scripts/strip.mjs <out.jpg>
import { chromium } from 'playwright';
import { createServer } from 'vite';

const out = process.argv[2] ?? 'shots/strip.jpg';
const server = await createServer({ server: { port: 5299, strictPort: false }, logLevel: 'silent' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
await page.addInitScript(() => (window.__fullQuality = true));
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction(() => window.__player && document.querySelector('#world.ready'), null, { timeout: 30000 });
await page.waitForTimeout(800);
await page.addStyleTag({ content: '#app{visibility:hidden}' });
await page.evaluate(() => {
  const w = window.__world, c = window.__player.controller, i = w.islands.get('campus').top;
  c.pos.x = i.x + 2.6; c.pos.z = i.z - 0.4;
  const r = Math.SQRT1_2, u = 1 / Math.sqrt(6);
  w.iso.maxScale = 400;
  w.addUpdater(() => {
    w.stopFollowing();
    const p = c.pos;
    w.iso.animateTo([(p.x - p.z) * r, (-p.x + 2 * (p.y + 1.1) - p.z) * u, 175], 0);
    return true;
  });
});
await page.keyboard.down('s');
await page.keyboard.down('d');
await page.waitForTimeout(250);
const frames = [], at = [];
for (let k = 0; k < 6; k++) {
  frames.push((await page.screenshot({ clip: { x: 210, y: 60, width: 480, height: 580 } })).toString('base64'));
  at.push(await page.evaluate(() => { const p = window.__player.controller; return [p.pos.x.toFixed(2), p.pos.z.toFixed(2), p.distance.toFixed(2)].join(' '); }));
}
console.log(at.join(' | '));
const sheet = await browser.newPage({ viewport: { width: 1200, height: 970 } });
await sheet.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(3,400px)}img{width:400px;display:block}</style>${frames.map((f) => `<img src="data:image/png;base64,${f}">`).join('')}`);
await sheet.screenshot({ path: out, type: 'jpeg', quality: 88 });
await browser.close();
await server.close();
process.exit(0);

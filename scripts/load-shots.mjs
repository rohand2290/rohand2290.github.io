// Films the site loading, from the real build over a 4G-like connection, for before/after comparison.
//   npm run build && node scripts/load-shots.mjs <label> [desktop|phone] [hash]
// Writes shots/<label>/load-<view>-NN.jpg (the time in ms is in load-<view>.json) and exits 1 on any console error.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';

const [label = 'latest', only, hash = ''] = process.argv.slice(2);
const out = `shots/${label}`;
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 5198, strictPort: false }, logLevel: 'error' });
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const VIEWS = {
  desktop: { viewport: { width: 1440, height: 900 } },
  phone: { viewport: { width: 390, height: 844 }, hasTouch: true }, // not isMobile: the film stalls there
};
let failed = false;
for (const [name, view] of Object.entries(VIEWS)) {
  if (only && only !== name) continue;
  const page = await (await browser.newContext({ ...view, reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference' })).newPage();
  page.on('console', (m) => { if (m.type() === 'error') { failed = true; console.error(name, m.text()); } });
  page.on('pageerror', (e) => { failed = true; console.error(name, e.message); });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 80, downloadThroughput: 1.1e6, uploadThroughput: 4e5 });
  const frames = [];
  cdp.on('Page.screencastFrame', (f) => {
    frames.push({ t: f.metadata.timestamp * 1000, data: f.data });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); // the page may just have closed
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88 });
  const t0 = Date.now();
  await page.goto(base + hash, { waitUntil: 'commit' });
  await page.waitForTimeout(Number(process.env.FILM ?? 4500));
  await cdp.send('Page.stopScreencast');
  for (const f of readdirSync(out)) if (f.startsWith(`load-${name}-`)) rmSync(`${out}/${f}`);
  const times = [];
  let next = 0;
  for (const f of frames) {
    const t = Math.round(f.t - t0);
    if (t < next) continue;
    writeFileSync(`${out}/load-${name}-${String(times.length).padStart(2, '0')}.jpg`, Buffer.from(f.data, 'base64'));
    times.push(t);
    next = t + 90;
  }
  writeFileSync(`${out}/load-${name}.json`, JSON.stringify(times));
  console.log(name, times.length, 'frames', times.slice(0, 40).join(' '));
}
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);

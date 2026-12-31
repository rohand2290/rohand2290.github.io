// Puts the same shots from several labels side by side.
//   node scripts/sheet.mjs out.jpg <shot-view,...> <label> [label...]
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [out, names, ...labels] = process.argv.slice(2);
const src = (p) => `data:image/jpeg;base64,${readFileSync(p).toString('base64')}`;
const rows = names.split(',').map((n) => `<div>${labels.map((l) => `<img src="${src(`shots/${l}/${n}.jpg`)}">`).join('')}</div>`).join('');
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1800, height: 600 } });
const cell = names.includes('phone') && !names.includes('desktop') ? 360 : Math.floor(1780 / labels.length);
await p.setContent(`<style>body{margin:0;background:#000;width:max-content}div{display:flex;gap:6px;margin-bottom:6px}img{width:${cell}px;display:block}</style>${rows}`);
await (await p.$('body')).screenshot({ path: out, type: 'jpeg', quality: 88 });
await b.close();

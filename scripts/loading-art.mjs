// Draws the loading page's pictures: node scripts/loading-art.mjs
// The sky is the real world's, without its islands and very small, so it blurs into what the visitor is about to see.
// The clouds come from the sky shader's own shapes. Needs cwebp. Run it again after the sky changes.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 5197, strictPort: false }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
mkdirSync('public/loading', { recursive: true });
const save = (name, png, ...how) => {
  writeFileSync(`shots/${name}.png`, png);
  execFileSync('cwebp', ['-quiet', ...how, `shots/${name}.png`, '-o', `public/loading/${name}.webp`]);
  rmSync(`shots/${name}.png`);
};

const sky = async (name, width, height, small) => {
  const page = await browser.newPage({ viewport: { width, height } });
  // The far-off islets would only be green smudges, so they go too.
  await page.route('**/src/scene/sky.ts*', async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()).replace('if (i == 0 || i == 2)', 'if (false)') });
  });
  await page.goto(base);
  await page.waitForFunction(() => window.__world && document.querySelector('#world.ready'));
  await page.addStyleTag({ content: '#app, #loading { visibility: hidden !important }' });
  await page.evaluate(() => { for (const c of window.__world.scene.children) c.visible = c.name === 'sky'; });
  await page.waitForTimeout(1500);
  save(name, await page.screenshot(), '-resize', String(small), '0', '-q', '82');
};

const clouds = async () => {
  const page = await browser.newPage();
  await page.goto(`${base}resume/`);
  return page.evaluate(async () => {
    const { CLOUD_GLSL } = await import('/src/scene/sky.ts');
    const { NOISE_GLSL } = await import('/src/scene/lighting.ts');
    const draw = (w, h, main) => {
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
      const gl = c.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true });
      const prog = gl.createProgram();
      for (const [type, src] of [
        [gl.VERTEX_SHADER, 'attribute vec2 a; varying vec2 vUv; void main() { vUv = a * 0.5 + 0.5; gl_Position = vec4(a, 0.0, 1.0); }'],
        [gl.FRAGMENT_SHADER, `#define OCTAVES 2
precision highp float; varying vec2 vUv;
${NOISE_GLSL}${CLOUD_GLSL}
const vec3 SHADE = vec3(0.285, 0.265, 0.38), LIT = vec3(0.56, 0.46, 0.55), EDGE = vec3(0.80, 0.62, 0.49), MIST = vec3(0.335, 0.295, 0.385);
/** One row of cloud, shaded as the sky shades it. */
vec4 row(vec2 p, float seed, float wide, float rise, float sun) {
  float d = bank(p, seed, -1.0, wide), toward = bank(p + vec2(-0.1, 0.17), seed, -1.0, wide);
  float slope = clamp(0.3 + (d - toward) * 2.1, 0.0, 1.0);
  float lit = mix(slope, 0.5 * smoothstep(0.2, 0.4, slope) + 0.5 * smoothstep(0.52, 0.72, slope), 0.65);
  float low = smoothstep(rise + 0.5, -0.35, p.y);
  vec3 c = mix(SHADE, LIT, mix(0.5, lit, 0.72) * mix(1.0, 0.35, low));
  c = mix(c, EDGE, smoothstep(0.26, 0.03, d) * smoothstep(0.55, 0.95, lit) * smoothstep(0.75, 0.35, low) * sun * 0.8);
  c = mix(c, mix(LIT, MIST, 0.15 + 0.6 * low), 0.8 * smoothstep(0.14, 0.02, d) * (1.0 - smoothstep(0.55, 0.95, lit))); // no dark line round the edge
  return vec4(c, smoothstep(0.0, 0.07, d));
}
${main}`],
      ]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(prog, s);
      }
      gl.linkProgram(prog);
      gl.useProgram(prog);
      gl.viewport(0, 0, w, h);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return c.toDataURL('image/png').split(',')[1];
    };
    return {
      // Three rows of the cloud sea, nearest last, sinking into mist.
      sea: draw(1600, 720, `void main() {
        vec2 q = vec2(vUv.x * 1600.0 / 720.0, vUv.y);
        vec4 o = vec4(MIST, 0.0);
        for (int i = 0; i < 3; i++) {
          float k = float(i), scale = 3.3 - 0.55 * k;
          vec2 p = vec2(q.x, q.y - (0.56 - 0.24 * k)) * scale; p.x += 3.1 + k * 9.3;
          vec4 c = row(p, 36.6 + k * 3.7, 2.5, 0.75, mix(1.0, 0.25, smoothstep(0.1, 0.9, vUv.x)));
          float a = max(c.a, smoothstep(0.1, -0.3, p.y));
          c.rgb = mix(c.rgb, MIST * (1.05 - 0.08 * k), smoothstep(0.35, -0.5, p.y) * 0.9);
          float both = a + o.a * (1.0 - a);
          o = vec4((c.rgb * a + o.rgb * o.a * (1.0 - a)) / max(both, 0.001), both);
        }
        gl_FragColor = o;
      }`),
      // High banks on their own, their feet dissolving.
      ...Object.fromEntries([['bank', 8.5, 4.7], ['bank2', 20.5, 6.4]].map(([name, at, seed]) => [name, draw(1100, 620, `void main() {
        vec2 p = vec2((vUv.x - 0.5) * 3.9 * 1.02, vUv.y * 2.2 - 0.62); p.x += 3.9 * ${at.toFixed(1)};
        vec4 c = row(p, ${seed.toFixed(1)}, 3.9, 0.6, 0.9);
        c.rgb = mix(c.rgb, MIST, 0.75 * smoothstep(0.3, -0.3, p.y));
        c.a *= smoothstep(-0.22, 0.3, p.y + 0.3 * (vnoise(vec2(p.x * 2.0, 3.0)) - 0.5)) * smoothstep(0.5, 0.42, abs(vUv.x - 0.5));
        gl_FragColor = c;
      }`)])),
    };
  });
};
const [art] = await Promise.all([clouds(), sky('sky', 1440, 900, 420), sky('sky-tall', 390, 844, 220)]);
save('sea', Buffer.from(art.sea, 'base64'), '-q', '62', '-alpha_q', '60');
for (const name of ['bank', 'bank2']) save(name, Buffer.from(art[name], 'base64'), '-q', '62', '-alpha_q', '100');
await browser.close();
await server.close();
process.exit(0);

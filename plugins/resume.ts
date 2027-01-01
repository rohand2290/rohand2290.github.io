// Generates /resume/index.html from the same content files the world uses,
// so the two views can never drift apart. The page needs no JavaScript.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { marked } from 'marked';
import type { Plugin } from 'vite';
import {
  isPlaceholder,
  parseMarkdownFile,
  resolveHref,
  shiftHeadings,
  sortItems,
  keepParts,
} from '../src/content/frontmatter.ts';
import type { ContentItem, SiteSpec, WorldSpec } from '../src/content/types.ts';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

export function loadContent(root: string) {
  const contentDir = join(root, 'content');
  const world = JSON.parse(readFileSync(join(contentDir, 'islands.json'), 'utf8')) as WorldSpec;
  const site = JSON.parse(readFileSync(join(contentDir, 'site.json'), 'utf8')) as SiteSpec;
  const items: ContentItem[] = walk(contentDir)
    .filter((p) => p.endsWith('.md'))
    .map((p) => {
      const rel = relative(contentDir, p).split(sep);
      const item = parseMarkdownFile(readFileSync(p, 'utf8'), rel[rel.length - 1].replace(/\.md$/, ''));
      if (!item.island) item.island = rel[0];
      return item;
    });
  return { world, site, items };
}

function linkHtml(l: { label: string; href: string }): string {
  if (isPlaceholder(l.href)) return `<span class="ph">${esc(l.label)}: ${esc(l.href)}</span>`;
  return `<a href="${esc(resolveHref(l.href))}">${esc(l.label)}</a>`;
}

/** The world's own typefaces, served beside the page so it needs neither JavaScript nor another site. */
const FONTS = {
  'pixelify-600.woff2': '@fontsource/pixelify-sans/files/pixelify-sans-latin-600-normal.woff2',
  'plex-400.woff2': '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2',
  'plex-600.woff2': '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff2',
};
const fontFile = (root: string, name: string) => readFileSync(join(root, 'node_modules', FONTS[name as keyof typeof FONTS]));

export function buildResumeHtml(root: string): string {
  const { world, site, items } = loadContent(root);
  const hasPdf = existsSync(join(root, 'public', 'resume.pdf'));

  // Group islands by resume section, keeping the order islands appear in islands.json.
  const sections = new Map<string, ContentItem[]>();
  for (const island of world.islands) {
    const list = sections.get(island.resumeSection) ?? [];
    list.push(...sortItems(items.filter((i) => i.island === island.id)));
    sections.set(island.resumeSection, list);
  }

  const body = [...sections.entries()]
    .map(
      ([title, list]) => `
    <section>
      <h2>${esc(title)}</h2>
      ${list
        .map(
          (item) => `
      <article id="${esc(item.island)}-${esc(item.id)}">
        <h3>${esc(item.title)}</h3>
        <p class="eyebrow">${esc(item.eyebrow)}</p>
        <p class="summary">${esc(item.summary)}</p>
        ${keepParts(shiftHeadings(marked.parse(item.body, { async: false }) as string, 2))}
        ${item.links.length ? `<p class="links">${item.links.map(linkHtml).join(' · ')}</p>` : ''}
      </article>`,
        )
        .join('')}
    </section>`,
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(site.fullName)} · Resume</title>
<meta name="description" content="${esc(site.fullName)}: ${esc(site.tagline)}. Plain, printable resume.">
<meta name="theme-color" content="#191724">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<style>
  :root { --paper:#191724; --ink:#e0def4; --muted:#a9a5c0; --frame:#9ccfd8; --plate:#26233a; --line:#524f67; --accent:#f6c177; color-scheme: dark; }
  @font-face { font-family: "Pixelify Sans"; font-weight: 600; font-display: swap; src: url(pixelify-600.woff2) format("woff2"); }
  @font-face { font-family: "IBM Plex Mono"; font-weight: 400; font-display: swap; src: url(plex-400.woff2) format("woff2"); }
  @font-face { font-family: "IBM Plex Mono"; font-weight: 600; font-display: swap; src: url(plex-600.woff2) format("woff2"); }
  * { box-sizing: border-box; }
  html { background: var(--paper); color: var(--ink); }
  .banner { display: block; width: 100%; height: clamp(190px, 34vw, 400px); object-fit: cover; object-position: 50% 45%;
    -webkit-mask-image: linear-gradient(#000 62%, transparent); mask-image: linear-gradient(#000 62%, transparent); }
  h1, h2, h3 { font-family: "Pixelify Sans", ui-sans-serif, system-ui, sans-serif; font-weight: 600; }
  strong, h4 { font-weight: 600; }
  body { margin: 0; }
  .page { position: relative; margin: -3.5rem auto 0; max-width: 48rem; padding: 0 1rem 4rem; }
  body {
    font: 15px/1.55 "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
  a { color: var(--frame); text-underline-offset: 2px; }
  a:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
  @media (max-width: 640px) { .banner { height: 230px; object-position: 50% 30%; } .page { margin-top: -1.6rem; } }
  header { margin-bottom: 2rem; }
  h1 { font-size: clamp(2rem, 7vw, 2.6rem); text-shadow: 0 2px 0 var(--paper), 0 0 16px var(--paper); line-height: 1.1; margin: 0 0 .25rem; letter-spacing: -0.01em; }
  .tagline { margin: 0; color: var(--muted); }
  .actions { margin-top: .9rem; display: flex; flex-wrap: wrap; gap: .5rem; }
  .actions a { display: inline-flex; align-items: center; min-height: 44px; padding: .4rem 1.1rem; border-radius: 14px; color: var(--ink); font-size: .93rem;
    box-shadow: inset 0 1px 0 rgba(246,193,119,.34), inset 0 0 0 1px rgba(224,222,244,.07);
    text-decoration: none; background: #433b5c; }
  .actions a:hover { background: #524970; }
  .actions a.primary:hover { background: #fad39b; }
  .actions a.primary { background: var(--accent); color: var(--paper); font-weight: 600; box-shadow: inset 0 1px 0 #ffe6c0; }
  h2 { font-size: 1.5rem; line-height: 1.1; margin: 2.5rem 0 .9rem; color: var(--accent); }
  article { margin-bottom: 1.1rem; padding: 1.2rem 1.4rem 1.3rem; background: linear-gradient(174deg, #322c45, #2f2941 120px, #262235 240px, #221f30); border-radius: 20px;
    box-shadow: inset 0 1px 0 rgba(246,193,119,.34), inset 0 0 0 1px rgba(224,222,244,.05); break-inside: avoid; }
  h3 { font-size: 1.3rem; line-height: 1.2; margin: 0 0 .15rem; }
  h4 { font-size: .9rem; margin: .9rem 0 .2rem; }
  .eyebrow { margin: 0; font-size: .75rem; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
  .summary { margin: .3rem 0; }
  article p, article ul { margin: .35rem 0; }
  ul { padding-left: 1.2rem; }
  .links { font-size: .85rem; }
  .ph { color: var(--muted); }
  .notice { display: none; background: var(--plate); color: var(--ink); padding: .75rem 1rem; margin-bottom: 1.5rem; }
  #no-webgl:target { display: block; }
  @media print {
    :root { --paper:#fff; --ink:#191724; --muted:#524f67; --frame:#26233a; --accent:#191724; --line:#908caa; color-scheme: light; }
    .banner { display: none; }
    h1 { text-shadow: none; }
    .page { margin: 0; padding: 0; max-width: none; }
    article { background: none; box-shadow: none; padding: 0; }
    body { font-size: 11pt; }
    .actions, .notice { display: none !important; }
    a { color: inherit; }
    .links a[href^="http"]::after { content: " (" attr(href) ")"; }
  }
</style>
</head>
<body>
  <img class="banner" src="../islands.webp" alt="" width="1800" height="640">
  <div class="page">
  <p class="notice" id="no-webgl" role="status">Your browser can't show the 3D world (WebGL is unavailable), so here's the plain version. Nothing is missing.</p>
  <header>
    <h1>${esc(site.fullName)}</h1>
    <p class="tagline">${esc(site.tagline)}</p>
    <nav class="actions" aria-label="Resume actions">
      ${hasPdf ? '<a class="primary" href="../resume.pdf" download>Download PDF</a>' : ''}
      <a href="../">Back to the islands</a>
    </nav>
  </header>
  <main>${body}
  </main>
  </div>
</body>
</html>
`;
}

export function resumePlugin(): Plugin {
  let root = process.cwd();
  return {
    name: 'resume-page',
    configResolved(config) {
      root = config.root;
    },
    configureServer(server) {
      server.watcher.add(join(root, 'content'));
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').split('?')[0].split('#')[0];
        if (url === '/resume' || url === '/resume/' || url === '/resume/index.html') {
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(buildResumeHtml(root));
          return;
        }
        const font = url.match(/^\/resume\/([\w-]+\.woff2)$/)?.[1];
        if (font && font in FONTS) {
          res.setHeader('Content-Type', 'font/woff2');
          res.end(fontFile(root, font));
          return;
        }
        next();
      });
    },
    transformIndexHtml(html) {
      const { site } = loadContent(root);
      return html
        .replaceAll('%SITE_NAME%', esc(site.name))
        .replaceAll('%SITE_FULL_NAME%', esc(site.fullName))
        .replaceAll('%SITE_TAGLINE%', esc(site.tagline))
        .replaceAll('%SITE_DESCRIPTION%', esc(site.description));
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'resume/index.html', source: buildResumeHtml(root) });
      for (const name of Object.keys(FONTS)) this.emitFile({ type: 'asset', fileName: `resume/${name}`, source: fontFile(root, name) });
    },
  };
}

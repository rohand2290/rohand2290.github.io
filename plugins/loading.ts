import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/** Puts the loading page's two tiny pictures of the sky straight into index.html, so they are there at the very first paint. */
export function loadingPlugin(): Plugin {
  const uri = (name: string) => `data:image/webp;base64,${readFileSync(new URL(`../public/loading/${name}.webp`, import.meta.url)).toString('base64')}`;
  return {
    name: 'loading-sky',
    transformIndexHtml: { order: 'pre', handler: (html) => html.replace('%SKY_TALL%', uri('sky-tall')).replace('%SKY%', uri('sky')) },
  };
}

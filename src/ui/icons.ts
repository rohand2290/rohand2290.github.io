/** Small line icons for the interface, drawn on a 20-unit grid. Decorative: the text beside them carries the meaning. */
const PATHS: Record<string, string> = {
  soundOn: '<path d="M3 8v4h3l4 3.5v-11L6 8z" class="f"/><path d="M13 7.5a3.6 3.6 0 0 1 0 5M15.4 5a7 7 0 0 1 0 10"/>',
  soundOff: '<path d="M3 8v4h3l4 3.5v-11L6 8z" class="f"/><path d="m13.2 8 4 4m0-4-4 4"/>',
  storm: '<path d="M5.4 11.5a3 3 0 0 1 .2-6 4.4 4.4 0 0 1 8.3.6 2.8 2.8 0 0 1 .4 5.4"/><path d="M10.8 8.5 8 13h3.4l-2 4.5"/>',
  drizzle: '<path d="M5.4 11.5a3 3 0 0 1 .2-6 4.4 4.4 0 0 1 8.3.6 2.8 2.8 0 0 1 .4 5.4z"/><path d="m7 14-.8 2.4M10.4 14l-.8 2.4M13.8 14l-.8 2.4"/>',
  clear: '<path d="M15.8 12.3A6.6 6.6 0 0 1 7.7 4.2a6.6 6.6 0 1 0 8.1 8.1z" class="f"/><path d="M14 3.4v3M12.5 4.9h3"/>',
  skip: '<path d="M3.5 5.5 9 10l-5.500 4.500zM10 5.500 15.500 10 10 14.500z" class="f"/><path d="M17 5.500v9"/>',
  campus: '<path d="M3 8.500 10 4l7 4.500zM3 16.500h14" class="f"/><path d="M5.200 9v7M8.400 9v7M11.600 9v7M14.800 9v7"/>',
  lab: '<path d="M3 16.500V10l4 2.500V10l4 2.500V4.500h3l.6 12z" class="f"/><path d="M2.500 16.500h15"/>',
  grove: '<path d="M2.800 10.500C3 6.500 6 4 10 4s7 2.500 7.200 6.500z" class="f"/><path d="M8.400 11v3.500a1.600 1.600 0 0 0 3.200 0V11"/>',
  arcade: '<path d="M5 17V4.500h8.500L15 11v6z"/><path d="M7.500 7h4.300l.6 3H7.500z" class="f"/><path d="M7.500 13h3"/>',
  lighthouse: '<path d="M8 8.500h4l1.500 8.500h-7z" class="f"/><path d="M7.500 8.500v-3L10 3l2.500 2.500v3M5 6 2.500 5M5 7.500 2.500 8.500M15 6l2.500-1M15 7.500l2.500 1"/>',
};

export function icon(name: string): SVGSVGElement | null {
  if (!PATHS[name]) return null;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('class', 'ico');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = PATHS[name];
  return svg;
}

/** Sets a button's text with an icon before it. The text stays in the page even where only the icon shows. */
export function setLabel(el: HTMLElement, name: string, text: string) {
  const span = document.createElement('span');
  span.className = 'txt';
  span.textContent = text;
  const svg = icon(name);
  el.replaceChildren(...(svg ? [svg, span] : [span]));
}

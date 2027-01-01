/** The loading page (styles/loading.css): lights a lamp for each step, then parts the clouds on the world. */
const root = document.documentElement;
const el = document.getElementById('loading');
const lamps = [...(el?.querySelectorAll('.lamp') ?? [])];

/** Between two lamps, however quickly the steps come, so they are seen to light one by one. */
const BEAT = 90;
/** How long the clouds take to clear, and the camera to settle (ms). */
export const ARRIVAL = 1600;

let lit = 0;
let free = 0;

/** Lights lamps up to the nth. Resolves once this has had a chance to reach the screen, so long work can follow. */
export function light(n: number): Promise<void> {
  const now = performance.now();
  for (; lit < Math.min(n, lamps.length); lit++) {
    const lamp = lamps[lit];
    free = Math.max(free + BEAT, now);
    setTimeout(() => lamp.classList.add('lit'), free - now);
  }
  return new Promise((done) => {
    // A hidden tab draws no frames, but it can still get the world ready.
    const late = setTimeout(done, 120);
    requestAnimationFrame(() => setTimeout(() => { clearTimeout(late); done(); }));
  });
}

/** Everything is ready: lets the last lamp catch, then opens onto the world. Resolves as the clouds begin to part. */
export async function reveal(): Promise<void> {
  await new Promise((done) => setTimeout(done, Math.max(0, free - performance.now()) + 300));
  root.classList.remove('loading');
  root.classList.add('arriving', 'parting');
  setTimeout(() => {
    root.classList.remove('arriving', 'parting');
    el?.remove();
  }, ARRIVAL + 100);
}

/** Rosé Pine (main): https://rosepinetheme.com/palette */
export const rosePine = {
  base: '#191724', surface: '#1f1d2e', overlay: '#26233a',
  muted: '#6e6a86', subtle: '#908caa', text: '#e0def4',
  love: '#eb6f92', gold: '#f6c177', rose: '#ebbcba',
  pine: '#31748f', foam: '#9ccfd8', iris: '#c4a7e7',
  highlightLow: '#21202e', highlightMed: '#403d52', highlightHigh: '#524f67',
} as const;

const rp = rosePine;

/** Blends two hex colors; every in-between color in the world is made this way, so it stays on palette. */
export function mix(a: string, b: string, t: number): string {
  const n = (h: string) => parseInt(h.slice(1), 16);
  const ch = (s: number) => {
    const x = (n(a) >> s) & 255, y = (n(b) >> s) & 255;
    return Math.round(x + (y - x) * t);
  };
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}

// The world's value plan, dark to light: sky, rock, grass, props, water highlights, lamps.
const rock = mix(rp.highlightHigh, rp.muted, 0.45);
// Pine turned clearly green, so lawns never read as water (which stays pine and foam).
const grass = mix(mix('#3f8a68', rp.pine, 0.15), rp.muted, 0.1);

export const palette = {
  skyStorm: rp.overlay, cloudNear: rp.highlightMed, cloudFar: rp.surface,
  rain: mix(rp.subtle, rp.foam, 0.4), flash: mix(rp.text, rp.foam, 0.25),
  grassWet: grass, grassSpeck: mix(grass, rp.foam, 0.3), grassTip: mix(mix(grass, rp.gold, 0.16), rp.foam, 0.06),
  dirtLit: rock, dirtShadow: rp.highlightMed,
  bark: rp.overlay, ropePlank: mix(mix(rp.rose, rp.gold, 0.15), rp.highlightHigh, 0.45), brick: rp.love,
  puddle: rp.pine, warmLight: rp.gold, crtScreen: rp.foam,
  // interface
  paper: rp.text, ink: rp.base, plate: rp.overlay,
  noteFrame: rp.highlightMed, buttonPrimary: rp.gold,
};

const brick = mix(rp.love, rp.highlightHigh, 0.4);
const slate = mix(rp.highlightHigh, rp.iris, 0.12);
const plaster = mix(rp.text, rp.rose, 0.3);
const violet = mix(rp.iris, rp.muted, 0.5);

/** Prop colors that sit between palette tokens. Love and rose stay small; gold means "lit". */
export const propColors = {
  roof: slate,
  // Royce Hall on Campus: dusky rose brick, muted gold tile roofs, a pale arcaded base, dark openings.
  roycWall: brick,
  roycRoof: mix(rp.gold, rp.highlightHigh, 0.5),
  roycBase: plaster,
  roycShadow: rp.overlay,
  // The Lab factory: soft violet walls, rose smokestacks with pale collars, slate roofs.
  labWall: violet,
  labRoof: slate,
  labTrim: plaster,
  labStack: brick,
  labDoor: rp.subtle,
  cabinet: rp.highlightMed,
  // Bare trees and sign posts.
  trunk: mix(rp.muted, rp.rose, 0.15),
  // Arcade cabinets: violet uprights with rose fronts and gold edge trim.
  cabinetSide: violet,
  cabinetFront: mix(rp.rose, rp.muted, 0.25),
  cabinetTrim: rp.gold,
  cabinetBezel: rp.base,
  cabinetButton: rp.love,
  cabinetStick: rp.base,
  lighthouseWhite: plaster,
  lighthouseBand: brick,
  lighthouseRoof: brick,
  lighthouseFrame: rp.highlightMed,
  lighthouseStone: rp.muted,
  lighthouseRock: rock,
  helixBlue: mix(rp.pine, rp.foam, 0.35),
  // Rope bridges: weathered rose boards and posts, pale rope rails and lashings.
  bridgePost: mix(rp.rose, rp.muted, 0.35),
  bridgeRope: rp.subtle,
  gullBody: rp.text,
  gullWing: mix(rp.text, rp.subtle, 0.3),
  gullTip: rp.base,
  gullBeak: rp.gold,
  fishBody: rp.gold,
  fishStripe: rp.text,
  fishEye: rp.base,
  catFur: mix(rp.gold, rp.love, 0.12),
  catCream: mix(rp.rose, rp.text, 0.4),
  catEye: rp.base,
  catNose: rp.love,
  // The Grove's glowing mushrooms: iris caps stepping toward rose-white crowns, foam gills and threads.
  shroomBrim: mix(rp.iris, rp.highlightHigh, 0.62),
  shroomCap: mix(rp.iris, rp.muted, 0.42),
  shroomCrown: mix(rp.iris, rp.rose, 0.3),
  shroomGill: rp.foam,
  shroomStem: mix(rp.subtle, rp.rose, 0.25),
  shroomFoot: mix(rp.subtle, rp.muted, 0.4),
  shroomSpot: rp.text,
  shroomGlow: rp.iris,
  mycelium: mix(rp.foam, rp.pine, 0.62), // dimmer than the mushrooms it joins
  spore: mix(rp.foam, rp.text, 0.4),
  forestTrunk: mix(rp.overlay, rp.pine, 0.12),
  waterDeep: rp.pine,
  waterLight: mix(rp.pine, rp.foam, 0.55),
  waterFoam: mix(rp.foam, rp.text, 0.6),
  tuft: mix(grass, rp.base, 0.3),
  smoke: rp.subtle,
  chimney: rp.highlightHigh,
  stone: rp.muted,
  // Trees, timber and paving.
  pineDark: mix(mix(rp.pine, rp.base, 0.4), grass, 0.35),
  pineLight: mix(mix(rp.pine, rp.foam, 0.15), grass, 0.6),
  blossom: mix(mix(rp.love, rp.rose, 0.55), mix(rp.text, rp.iris, 0.3), 0.42), // cool enough to stay pink in the golden light
  wood: mix(rp.rose, rp.highlightHigh, 0.58),
  woodDark: mix(rp.rose, rp.overlay, 0.78),
  tileLight: mix(rp.subtle, rp.iris, 0.2),
  tileDark: mix(rp.highlightHigh, rp.iris, 0.1),
  marqueeBody: mix(rp.highlightMed, rp.iris, 0.14),
  marqueeFace: rp.surface,
};

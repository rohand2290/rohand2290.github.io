import { BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Euler, ExtrudeGeometry, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Shape, Vector3 } from 'three';
import { mix, palette, propColors, rosePine as rp } from '../../palette';
import type { PropSpec } from '../../content/types';
import { emissiveMaterial, litMaterial } from '../lighting';
import { ball, lathe, Sculpt } from '../sculpt';
import type { PropContext } from './index';

/**
 * Quire's object: a slanted reading desk with an oversized open book on it. The pages glow, and
 * every so often one peels off and sails away on the wind. In its own frame the reader stands at +z.
 */

/** How far the desk turns from facing +z: mostly toward the viewer, with one side showing. */
const YAW = 0.42;
const TILT = 0.28;
/** Middle of the desktop, and how far the book lies above it. */
const TOP = new Vector3(0, 1.3, 0);
const HALF_W = 0.92, HALF_D = 0.62;

const deskFrame = (p: Vector3) => new Matrix4().makeRotationY(YAW).setPosition(p);
const bookFrame = (p: Vector3) =>
  deskFrame(p).multiply(new Matrix4().makeRotationX(TILT).setPosition(TOP)).multiply(new Matrix4().makeTranslation(0, 0.07, 0));

/** A flat outline pushed out `depth` along z, centered, with softly rounded edges. */
function slab(outline: Shape, depth: number, round: number): BufferGeometry {
  return new ExtrudeGeometry(outline, { depth: depth - round * 2, bevelEnabled: true, bevelSize: round, bevelThickness: round, bevelOffset: -round, bevelSegments: 3, curveSegments: 10 })
    .translate(0, 0, -depth / 2 + round);
}

function rounded(w: number, h: number, r: number): Shape {
  const s = new Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}

/** The desk at full size, standing on y = 0: two waisted side boards, a stretcher, and a slanted top with a lip. */
export function deskForm(): BufferGeometry {
  const { wood } = propColors;
  const side = mix(wood, rp.overlay, 0.3), top = mix(wood, rp.rose, 0.22), trim = mix(rp.gold, wood, 0.35);
  const s = new Sculpt();
  const board = new Shape();
  board.moveTo(-0.58, 0).lineTo(-0.58, 0.1).quadraticCurveTo(-0.14, 0.18, -0.19, 0.62).quadraticCurveTo(-0.24, 1.05, -0.56, 1.14);
  board.lineTo(0.56, 1.46).quadraticCurveTo(0.2, 1.05, 0.17, 0.62).quadraticCurveTo(0.14, 0.18, 0.58, 0.1).lineTo(0.58, 0);
  // The outline runs along (z, y): turned a quarter, its tall side is at the back.
  for (const x of [-0.72, 0.72]) s.add(slab(board, 0.17, 0.035), side, { at: [x, 0, 0], turn: [0, Math.PI / 2, 0] });
  s.add(lathe([[0, -0.72], [0.07, -0.72], [0.055, -0.3], [0.085, 0], [0.055, 0.3], [0.07, 0.72], [0, 0.72]], 16), top, { at: [0, 0.5, 0], turn: [0, 0, Math.PI / 2] });
  s.add(slab(rounded(2.16, 1.5, 0.14), 0.13, 0.045), top, { at: [TOP.x, TOP.y, TOP.z], turn: [TILT - Math.PI / 2, 0, 0] });
  // A gold lip along the low edge keeps the book from sliding off.
  const c = Math.cos(TILT), d = Math.sin(TILT);
  s.add(slab(rounded(1.96, 0.13, 0.05), 0.09, 0.035), trim, { at: [0, TOP.y - d * 0.7 + c * 0.1, c * 0.7 + d * 0.1], turn: [TILT, 0, 0] });
  return s.geometry();
}

/** The cover the pages lie in, flat in the book's own frame, with a ribbon hanging over the lip. */
export function coverForm(): BufferGeometry {
  const cover = mix(rp.love, rp.overlay, 0.3);
  return new Sculpt()
    .add(slab(rounded(HALF_W * 2 + 0.14, HALF_D * 2 + 0.12, 0.07), 0.06, 0.025), cover, { at: [0, 0.03, 0], turn: [-Math.PI / 2, 0, 0] })
    .add(slab(rounded(0.1, 0.34, 0.02), 0.02, 0.008), rp.love, { at: [0.12, 0.06, HALF_D + 0.14], turn: [-Math.PI / 2 + 0.25, 0, 0] })
    .geometry();
}

// ---------- Pages ----------

/** Height of an open page over the cover, from the fold (0) to its outer edge (1). */
const rise = (u: number) => 0.075 + 0.2 * Math.sin(Math.PI * Math.min(1, u ** 0.5 * 0.97)) ** 0.9 * (1 - 0.25 * u);

/** A strip lying on the left (-1) or right (1) page between two fractions of its width. */
function onPage(side: number, u0: number, u1: number, z0: number, z1: number, lift = 0): BufferGeometry {
  const n = Math.max(2, Math.ceil((u1 - u0) * 22));
  const pos: number[] = [], nor: number[] = [], index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = u0 + ((u1 - u0) * i) / n, e = 0.01;
    const slope = (rise(Math.min(1, u + e)) - rise(Math.max(0, u - e))) / ((Math.min(1, u + e) - Math.max(0, u - e)) * HALF_W);
    const k = Math.hypot(slope, 1);
    for (const z of [z0, z1]) {
      pos.push(side * u * HALF_W, rise(u) + lift, z);
      nor.push((-side * slope) / k, 1 / k, 0);
    }
    if (i === n) continue;
    const a = i * 2;
    index.push(...(side > 0 ? [a, a + 1, a + 3, a, a + 3, a + 2] : [a, a + 3, a + 1, a, a + 2, a + 3]));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setIndex(index);
  return g;
}

/** Both open pages: a paragraph on each, a figure on the left, and one line picked out by a highlighter. */
function openPages(): BufferGeometry {
  // The light comes out of the fold: gold there, cooling to lavender at the outer edges.
  const fold = new Color(mix(rp.gold, rp.text, 0.35)), outer = new Color(mix(rp.text, rp.iris, 0.5));
  const paper = (p: Vector3) => fold.clone().lerp(outer, Math.min(1, Math.abs(p.x) / (HALF_W * 0.8)) ** 0.7);
  const edge = mix(rp.gold, rp.rose, 0.4), ink = mix(rp.iris, rp.highlightHigh, 0.55);
  const s = new Sculpt();
  for (const side of [-1, 1]) {
    s.add(onPage(side, 0, 1, -HALF_D, HALF_D), paper);
    // The thickness of the pages, seen along the front and the outer edge.
    const front = new Shape();
    front.moveTo(0, 0.05);
    for (let i = 0; i <= 20; i++) front.lineTo((side * HALF_W * i) / 20, rise(i / 20) - 0.004);
    front.lineTo(side * HALF_W, 0.05);
    s.add(new ExtrudeGeometry(front, { depth: HALF_D * 2 - 0.01, bevelEnabled: false }), edge, { at: [0, 0, -HALF_D + 0.005] });
    const lines = side < 0 ? [0.02, 0.17, 0.32, 0.47] : [-0.46, -0.31, -0.16, -0.01, 0.14, 0.29, 0.44];
    lines.forEach((z, i) => {
      const end = i === lines.length - 1 ? 0.6 : 0.86;
      const [u0, u1] = side > 0 ? [0.2, end] : [0.9 - (end - 0.16), 0.84];
      if (side > 0 && i === 2) s.add(onPage(side, 0.17, 0.89, z - 0.06, z + 0.06, 0.008), rp.gold);
      s.add(onPage(side, u0, u1, z - 0.022, z + 0.022, 0.014), ink);
    });
  }
  s.add(onPage(-1, 0.24, 0.82, -0.48, -0.12, 0.01), mix(rp.foam, rp.pine, 0.25));
  return s.geometry();
}

/** One loose sheet, curled along its length, about the size of a page. */
function looseSheet(): BufferGeometry {
  const n = 10, w = 0.62, d = 0.84;
  const pos: number[] = [], nor: number[] = [], index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n - 0.5, y = 0.16 * Math.sin(u * 5.2), k = Math.hypot(1, 0.83 * Math.cos(u * 5.2) / w);
    for (const z of [-d / 2, d / 2]) {
      pos.push(u * w, y, z);
      nor.push((-0.83 * Math.cos(u * 5.2)) / w / k, 1 / k, 0);
    }
    if (i < n) index.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setIndex(index);
  return new Sculpt().add(g, '#ffffff').geometry();
}

const SHEETS = 6;
const MOTES = 22;
const SHEET_LIFE = 9;
const NEAR = new Color(mix(rp.text, rp.gold, 0.28)), FAR = new Color(mix(rp.text, rp.iris, 0.16));
/** The way the wind blows, as in the grass and the chimney smoke. */
const TINY = new Vector3(1e-4, 1e-4, 1e-4);
const WIND = new Vector3(-1, 0, 0.55).normalize();

/** The glowing pages, and the loose ones that lift off. Added after the shadows are baked, because they move. */
export class BookPages {
  readonly group = new Group();
  private readonly sheets: InstancedMesh;
  /** Gold dust drawn along after them. */
  private readonly motes: InstancedMesh;
  private readonly c = new Color();
  private readonly from: Vector3;
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly e = new Euler();
  private readonly p = new Vector3();
  private readonly s = new Vector3();
  private placedStill = false;

  /** `at` is where the desk stands. */
  constructor(at: Vector3) {
    const frame = bookFrame(at);
    const open = new Mesh(openPages(), litMaterial({ vertexColors: true, glow: 0.22 }));
    open.applyMatrix4(frame);
    const material = litMaterial({ vertexColors: true, glow: 0.45 });
    material.side = DoubleSide;
    this.sheets = new InstancedMesh(looseSheet(), material, SHEETS);
    this.sheets.instanceMatrix.setUsage(DynamicDrawUsage);
    this.sheets.setColorAt(0, NEAR);
    this.motes = new InstancedMesh(new Sculpt().add(ball(0, 8), '#ffffff').geometry(), emissiveMaterial(1.6), MOTES);
    this.motes.instanceMatrix.setUsage(DynamicDrawUsage);
    for (let i = 0; i < MOTES; i++) this.motes.setColorAt(i, new Color(i % 3 ? rp.gold : rp.rose));
    this.sheets.frustumCulled = this.motes.frustumCulled = false;
    this.from = new Vector3(-0.3, 0.3, -0.1).applyMatrix4(frame);
    this.group.add(open, this.sheets, this.motes);
  }

  /** Where the wind has carried something `age` seconds after it left the book: up, and off in one long S. */
  private path(age: number) {
    const go = Math.max(0, age - 0.7); // it stands up off the page before the wind takes it
    const life = age / SHEET_LIFE;
    this.p.copy(this.from).addScaledVector(WIND, 0.24 * go ** 1.5);
    this.p.y += 0.35 * age ** 0.9 + 0.75 * Math.sin(life * Math.PI * 2.1) * Math.min(1, go);
    return this.p;
  }

  private place(i: number, age: number, odd: number) {
    const life = age / SHEET_LIFE, go = Math.max(0, age - 0.7), loose = Math.min(1, age / 1.6);
    this.path(age);
    this.p.y += (odd - 0.5) * 0.7 * Math.min(1, go * 0.4);
    this.e.set(TILT + loose * (0.25 + (0.3 + 0.5 * odd) * Math.sin(age * (0.8 + 0.5 * odd))), YAW + go * (0.55 * odd - 0.1), loose * (0.1 + 0.55 * Math.sin(age * 0.9 + odd * 5)));
    // Full size on the page, smaller as it goes, and gone before it stops.
    const size = Math.min(1, age / 0.35) * (1.12 - 0.62 * life) * Math.min(1, (1 - life) * 5) * (0.8 + 0.35 * odd);
    const curl = 0.2 + loose * (0.35 + 0.75 * odd);
    this.m.compose(this.p, this.q.setFromEuler(this.e), this.s.set(size, size * curl, size).max(TINY));
    this.sheets.setMatrixAt(i, this.m);
    this.sheets.setColorAt(i, this.c.copy(NEAR).lerp(FAR, Math.min(1, life * 2)));
  }

  update(t: number, still: boolean): boolean {
    if (still && this.placedStill) return false;
    this.placedStill = still;
    // Under reduced motion everything hangs in the air where one moment would have caught it.
    const at = (i: number, n: number, uneven: number) => {
      const s = (still ? 4 : t) + ((i + uneven * Math.sin(i * 2.4)) * SHEET_LIFE) / n;
      const turn = Math.floor(s / SHEET_LIFE);
      return { age: s - turn * SHEET_LIFE, odd: Math.abs(Math.sin((turn * n + i) * 7.7 + 1)) };
    };
    for (let i = 0; i < SHEETS; i++) {
      const { age, odd } = at(i, SHEETS, 0.28);
      this.place(i, age, odd);
    }
    for (let i = 0; i < MOTES; i++) {
      const { age, odd } = at(i, MOTES, 0.4);
      const life = age / SHEET_LIFE, spread = 0.12 + 0.4 * life;
      this.path(age).add(this.s.set(Math.sin(i * 5.1), Math.sin(i * 3.3) - 0.3, Math.cos(i * 5.1)).multiplyScalar(spread));
      const size = (0.04 + 0.045 * odd) * Math.sin(Math.PI * Math.min(1, life * 1.15)) * (still ? 1 : 0.75 + 0.25 * Math.sin(t * 3 + i));
      this.motes.setMatrixAt(i, this.m.compose(this.p, this.q.identity(), this.s.setScalar(Math.max(size, 1e-4))));
    }
    this.sheets.instanceMatrix.needsUpdate = this.motes.instanceMatrix.needsUpdate = true;
    this.sheets.instanceColor!.needsUpdate = true;
    return true;
  }
}

export function readingDesk(ctx: PropContext, p: Vector3, _spec: PropSpec) {
  ctx.solid.of('desk').push(deskFrame(p), '#ffffff');
  ctx.solid.of('cover').push(bookFrame(p), '#ffffff');
  // A neon tube under the front edge, like the ones on the marquee and the cabinets' trim.
  const c = Math.cos(TILT), s = Math.sin(TILT);
  const tube = new Matrix4().compose(new Vector3(0, TOP.y - s * 0.77 - c * 0.02, c * 0.77), new Quaternion(), new Vector3(1.8, 0.05, 0.05));
  ctx.emissive.push(deskFrame(p).multiply(tube), rp.love);
  const front = new Vector3(0, 1.75, 0.95).applyMatrix4(deskFrame(p));
  ctx.lights.addLamp(ctx.islandId, front, 3.8, palette.warmLight, 2.1);
  ctx.lights.addHalo(ctx.islandId, new Vector3(0, 1.7, 0.2).applyMatrix4(deskFrame(p)), 4, palette.warmLight, 0.12);
}

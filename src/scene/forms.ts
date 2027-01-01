import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, Euler, ExtrudeGeometry, Quaternion, Shape as Outline, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import { mix, propColors, rosePine as rp } from '../palette';
import { ball, lathe, Sculpt } from './sculpt';
import { coverForm, deskForm } from './props/readingDesk';

/**
 * Sculpted shapes for the scenery that boxes can't draw: mushroom caps and stems, the lighthouse's
 * tower and roof, and boulders. Each carries its own shading in vertex colors, which multiply the
 * instance color, so most are placed with white or a pale tint.
 */

export type Form = 'prism' | 'pyramid' | 'conic' | 'log' | 'strand' | 'trunk' | 'spray' | 'puff' | 'slab' | 'bough' | 'cabinet' | 'cap' | 'bell' | 'parasol' | 'bonnet' | 'dome' | 'stem' | 'pad' | 'drum' | 'ring' | 'tower' | 'spire' | 'desk' | 'cover' | 'rock0' | 'rock1' | 'rock2';

type Profile = [number, number][];

/** Cap outlines as [radius, height], unit wide and tall, from the middle of the underside to the crown. */
export const CAP: Profile = [
  [0, 0.16], [0.34, 0.13], [0.45, 0.02], [0.485, 0], [0.5, 0.06], [0.494, 0.15], [0.465, 0.31], [0.41, 0.49], [0.33, 0.67], [0.23, 0.83], [0.12, 0.95], [0, 1],
];
export const BELL: Profile = [
  [0, 0.14], [0.32, 0.1], [0.45, 0.01], [0.485, 0], [0.5, 0.05], [0.485, 0.17], [0.44, 0.36], [0.365, 0.57], [0.26, 0.77], [0.14, 0.93], [0, 1],
];
/** Wide and nearly flat, with a low boss in the middle. */
export const PARASOL: Profile = [
  [0, 0.34], [0.34, 0.26], [0.45, 0.04], [0.485, 0], [0.5, 0.1], [0.49, 0.25], [0.43, 0.44], [0.33, 0.58], [0.22, 0.69], [0.13, 0.84], [0.06, 0.96], [0, 1],
];
/** A tall pointed hat with a flared hem. */
export const BONNET: Profile = [
  [0, 0.1], [0.34, 0.07], [0.45, 0.01], [0.485, 0], [0.5, 0.03], [0.46, 0.1], [0.37, 0.24], [0.29, 0.42], [0.21, 0.62], [0.13, 0.82], [0.06, 0.95], [0, 1],
];

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Violet at the shoulder, rose at the crown, and pale at the hem where light from the gills comes through. */
function capForm(profile: Profile, lit = false): BufferGeometry {
  const body = new Color(mix(rp.iris, rp.highlightHigh, 0.62)), crown = new Color(mix(mix(rp.iris, rp.love, 0.3), rp.highlightHigh, 0.12));
  const hem = new Color(mix(rp.iris, rp.text, 0.6)), under = new Color(mix(rp.iris, rp.foam, 0.5));
  const g = new Sculpt().add(lathe(profile, 48), (p) => {
    const r = Math.hypot(p.x, p.z);
    if (p.y < 0.17 && r < 0.46) return under;
    const c = body.clone().lerp(crown, smooth(0.35, 0.95, p.y)).lerp(hem, lit ? 0.8 * smooth(0.5, 0.03, p.y) : 0.7 * smooth(0.3, 0.02, p.y));
    // Fine grooves running in from the hem.
    const groove = Math.sin(Math.atan2(p.z, p.x) * 24) > 0 ? 1 : 0;
    return c.multiplyScalar(1 - 0.13 * groove * smooth(0.62, 0.2, p.y));
  }, { at: [0, -0.5, 0] }).geometry();
  // Slightly out of round, with a hem that rises and falls.
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z) * 2;
    const k = 1 + (0.022 * Math.sin(a * 3 + 1) + 0.014 * Math.sin(a * 5)) * r;
    p.setXYZ(i, x * k, y + 0.05 * Math.sin(a * 4 + 2) * r ** 4, z * k);
  }
  return g;
}

/** Foot bulb, waist, a ragged skirt, and a flare into the cap. Bowed a little to one side. */
function stemForm(): BufferGeometry {
  const foot = new Color(mix(rp.subtle, rp.highlightHigh, 0.35)), top = new Color(mix(rp.text, rp.rose, 0.35));
  const g = new Sculpt()
    .add(lathe([[0.36, 0], [0.48, 0.04], [0.5, 0.09], [0.44, 0.18], [0.34, 0.32], [0.28, 0.52], [0.26, 0.74], [0.29, 0.9], [0.4, 1]], 20), (p) => foot.clone().lerp(top, smooth(0.02, 0.85, p.y)), { at: [0, -0.5, 0] })
    .add(lathe([[0.25, 0.69], [0.43, 0.62], [0.45, 0.635], [0.36, 0.7], [0.26, 0.77]], 20), mix(rp.text, rp.iris, 0.3), { at: [0, -0.5, 0] })
    .geometry();
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.13 * Math.sin(Math.PI * (p.getY(i) + 0.5)));
  return g;
}

/** The lighthouse shaft's width at a fraction of its height: it narrows to a waist, then flares. */
export const towerWidth = (t: number) => 1.2 * (t < 0.78 ? 1.56 - 0.5 * Math.sin((t / 0.78) * Math.PI * 0.5) : 1.06 + 0.42 * ((t - 0.78) / 0.22) ** 2);
export const TOWER = { height: 5.6, bands: 7 };

/** The banded shaft at full size, standing on y = 0. */
function towerForm(): BufferGeometry {
  const s = new Sculpt();
  const { height, bands } = TOWER;
  for (let i = 0; i < bands; i++) {
    const pts: Profile = [];
    for (let k = 0; k <= 5; k++) {
      const t = (i + k / 5) / bands;
      pts.push([towerWidth(t) / 2, t * height]);
    }
    s.add(lathe(pts, 32), i % 2 ? propColors.lighthouseBand : propColors.lighthouseWhite);
  }
  return s.geometry();
}

/** The lighthouse roof at full size: a bell-cast cone of sixteen metal sheets under a ball finial. */
function spireForm(): BufferGeometry {
  const sheet = new Color(propColors.lighthouseRoof), seam = sheet.clone().multiplyScalar(0.86);
  const pts: Profile = [[0, 0.06], [0.72, 0.02], [0.8, 0], [0.82, 0.04], [0.8, 0.09], [0.64, 0.24], [0.49, 0.46], [0.35, 0.75], [0.22, 1.05], [0.1, 1.34], [0.045, 1.46], [0, 1.48]];
  return new Sculpt()
    .add(lathe(pts, 32), (p) => (Math.floor((Math.atan2(p.z, p.x) / Math.PI) * 8 + 8.5) % 2 ? seam : sheet))
    .add(lathe([[0.03, 1.42], [0.025, 1.8], [0, 1.84]], 8), propColors.lighthouseFrame)
    .add(ball(0, 14), propColors.roycRoof, { at: [0, 1.54, 0], size: [0.17, 0.17, 0.17] })
    .geometry();
}

/**
 * A boulder: the solid left when a block is struck by a dozen flat cuts, then weathered until its
 * edges are round. About one unit across; upward faces are paler.
 */
function rockForm(seed: number): BufferGeometry {
  let a = seed * 2654435761;
  const rand = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const planes: { n: Vector3; d: number }[] = [];
  const cut = (yaw: number, pitch: number, d: number) =>
    planes.push({ n: new Vector3(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)), d });
  cut(rand() * 6, 1.32 + rand() * 0.15, 0.34 + rand() * 0.06);
  cut(0, -Math.PI / 2, 0.42);
  for (let i = 0; i < 6; i++) cut(((i + rand() * 0.6) / 6) * Math.PI * 2, 0.02 + rand() * 0.3, 0.38 + rand() * 0.12);
  for (let i = 0; i < 4; i++) cut(((i + rand() * 0.7) / 4) * Math.PI * 2, 0.7 + rand() * 0.3, 0.37 + rand() * 0.08);

  // Each point of a ball goes out to the nearest cut. Blending the cuts by a high power keeps the
  // faces broad and flat but wears every edge round.
  const WORN = 11;
  const g = new SphereGeometry(1, 15, 10);
  const p = g.getAttribute('position'), nor = g.getAttribute('normal'), v = new Vector3(), n = new Vector3(), col: number[] = [];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let sum = 0;
    n.set(0, 0, 0);
    for (const cut of planes) {
      const t = Math.max(0, cut.n.dot(v) / cut.d);
      sum += t ** WORN;
      n.addScaledVector(cut.n, t ** (WORN - 1) / cut.d);
    }
    v.multiplyScalar(sum ** (-1 / WORN));
    n.normalize();
    p.setXYZ(i, v.x, v.y, v.z);
    nor.setXYZ(i, n.x, n.y, n.z);
    // Paler on top, darker toward the ground.
    const c = (0.84 + 0.36 * smooth(0.25, 0.85, n.y)) * (0.86 + 0.28 * smooth(-0.4, 0.25, v.y));
    col.push(c, c, c);
  }
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.deleteAttribute('uv');
  return g;
}

/** A stepping stone: a worn slab, out of round, with a soft shoulder. */
function slabForm(): BufferGeometry {
  const g = new Sculpt().add(lathe([[0, -0.5], [0.5, -0.5], [0.5, 0], [0.47, 0.3], [0.4, 0.47], [0, 0.5]], 16), '#ffffff').geometry();
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x);
    const k = 1 + 0.07 * Math.sin(a * 2 + 0.6) + 0.06 * Math.sin(a * 3 + 2) + 0.025 * Math.sin(a * 5);
    p.setX(i, x * k);
    p.setZ(i, z * k);
  }
  return g;
}

/** One tier of a pine: boughs that sweep down and out to a scalloped hem, paler at their tips. */
function boughForm(): BufferGeometry {
  const g = lathe([[0, -0.3], [0.3, -0.34], [0.47, -0.45], [0.5, -0.43], [0.4, -0.25], [0.27, 0.02], [0.14, 0.3], [0, 0.5]], 45);
  const p = g.getAttribute('position'), col: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.min(1, Math.hypot(x, z) * 2);
    const tip = Math.abs(Math.cos(a * 4.5 + 0.5 * Math.sin(a * 2))); // nine boughs, unevenly spread
    const k = 1 + (0.24 * tip - 0.16 + 0.05 * Math.sin(a * 3 + 1)) * r * r;
    p.setXYZ(i, x * k, y - (0.13 * tip + 0.03 * Math.sin(a * 2)) * r ** 3, z * k);
    const t = (0.8 + 0.2 * smooth(0.1, 0.7, tip)) * (0.88 + 0.34 * r ** 4 * tip);
    col.push(t, t, t);
  }
  g.computeVertexNormals();
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.deleteAttribute('uv');
  return g;
}

/** An outline in (z, y) pushed out along x, one unit wide. */
function extruded(points: Profile): BufferGeometry {
  const g = new ExtrudeGeometry(new Outline(points.map(([z, y]) => new Vector2(z, y - 0.5))), { depth: 1, bevelEnabled: false });
  return g.translate(0, 0, -0.5).rotateY(-Math.PI / 2);
}

/**
 * The side of an upright arcade cabinet as [depth, height]: a kick panel set back under a control
 * deck that juts out, a screen leaning away, and a hood over it.
 */
export const CABINET: Profile = [[-0.5, 0], [0.26, 0], [0.26, 0.33], [0.46, 0.39], [0.5, 0.415], [0.5, 0.46], [0.47, 0.475], [0.2, 0.52], [0.08, 0.82], [0.32, 0.86], [0.36, 0.875], [0.36, 0.965], [0.32, 1], [-0.38, 1], [-0.5, 0.92]];

/** A billowing head of leaves or blossom: many round lobes grown out of one ball, darker in the creases and below. */
function puffForm(): BufferGeometry {
  const lobes: { c: Vector3; r: number }[] = [];
  for (let i = 0; i < 17; i++) {
    const y = 1 - (2 * (i + 0.5)) / 17, a = i * 2.39996, w = Math.sqrt(1 - y * y), k = Math.abs(Math.sin(i * 7.7));
    lobes.push({ c: new Vector3(Math.cos(a) * w, y * 0.9, Math.sin(a) * w).multiplyScalar(0.27 + 0.04 * k), r: 0.17 + 0.06 * k });
  }
  const g = new SphereGeometry(0.5, 44, 30);
  const p = g.getAttribute('position'), v = new Vector3(), col: number[] = [];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let far = 0.34;
    for (const { c, r } of lobes) {
      const b = v.dot(c), q = r * r - c.lengthSq() + b * b;
      if (q > 0) far = Math.max(far, b + Math.sqrt(q));
    }
    p.setXYZ(i, v.x * far, v.y * far, v.z * far);
    const t = (0.74 + 0.3 * smooth(-0.7, 0.7, v.y)) * (0.84 + 0.2 * smooth(0.35, 0.47, far));
    col.push(t, t, t);
  }
  g.computeVertexNormals();
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.deleteAttribute('uv');
  return g;
}

/** The Lab's double helix: how far its strands stand from the middle, how tall it is, and how often they wind round. Wound any tighter, its bends fold to points from where the camera stands. */
export const HELIX = { radius: 1.0, height: 6.9, turns: 1.12, start: 0.6 };
export const helixPoint = (t: number, side: number) => {
  const a = HELIX.start + t * HELIX.turns * Math.PI * 2 + side * Math.PI;
  return new Vector3(Math.cos(a) * HELIX.radius, t * HELIX.height, Math.sin(a) * HELIX.radius);
};

/** One strand of it at full size: a smooth round ribbon with soft ends. */
function strandForm(): BufferGeometry {
  const pts = Array.from({ length: 41 }, (_, i) => helixPoint(i / 40, 0));
  const tube = new TubeGeometry(new CatmullRomCurve3(pts), 90, 0.17, 12, false);
  const s = new Sculpt().add(tube, '#ffffff');
  for (const p of [pts[0], pts[40]]) s.add(ball(0, 14), '#ffffff', { at: [p.x, p.y, p.z], size: [0.5, 0.5, 0.5] });
  return s.geometry();
}

/** A blossom tree's trunk, which leans back and sweeps over: the points it runs through, from the roots to the fork. */
const TRUNK = [[0, -0.15, 0], [0.16, 0.45, -0.06], [0.36, 0.95, -0.15], [0.38, 1.45, -0.18], [0.2, 1.95, -0.15]].map(([x, y, z]) => new Vector3(x, y, z));

/** One smooth tapering sweep, with a few soft ridges winding up it. */
function trunkForm(): BufferGeometry {
  const curve = new CatmullRomCurve3(TRUNK), rings = 20, sides = 20;
  const g = new TubeGeometry(curve, rings, 1, sides, false);
  const p = g.getAttribute('position'), c = new Vector3(), v = new Vector3(), col: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const u = Math.floor(i / (sides + 1)) / rings, a = ((i % (sides + 1)) / sides) * Math.PI * 2;
    const ridge = Math.sin(a * 5 + u * 3.5);
    const r = (0.17 + 0.2 * (1 - u) ** 3 + 0.05 * (1 - u)) * (1 + 0.07 * ridge * (1 - 0.5 * u));
    curve.getPointAt(u, c);
    v.fromBufferAttribute(p, i).sub(c).multiplyScalar(r).add(c);
    p.setXYZ(i, v.x, v.y, v.z);
    const t = 0.94 + 0.07 * ridge;
    col.push(t, t, t);
  }
  g.computeVertexNormals();
  // The seam is one line on the bark, so both its sides must shade alike.
  const n = g.getAttribute('normal');
  for (let k = 0; k <= rings; k++) {
    const i = k * (sides + 1), j = i + sides;
    v.fromBufferAttribute(n, i).add(c.fromBufferAttribute(n, j)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    n.setXYZ(j, v.x, v.y, v.z);
  }
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.deleteAttribute('uv');
  return g;
}

/** A spray of loose petals facing +y. They all shade like the surface they lie on, so they fray its outline without looking like lumps. */
function sprayForm(): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  const q = new Quaternion(), e = new Euler(), v = new Vector3();
  for (let i = 0; i < 20; i++) {
    const a = i * 2.39996, d = 0.46 * Math.sqrt((i + 0.3) / 20), k = Math.abs(Math.sin(i * 12.99) * 437.5) % 1;
    q.setFromEuler(e.set(Math.sin(a) * (0.35 + 0.7 * k), a, -Math.cos(a) * (0.35 + 0.7 * k)));
    const at = (j: number) => v.set(Math.cos((j / 7) * Math.PI * 2) * 0.115, 0, Math.sin((j / 7) * Math.PI * 2) * 0.085).applyQuaternion(q).add(new Vector3(Math.cos(a) * d, 0.02 + 0.09 * k, Math.sin(a) * d)).toArray();
    const t = 0.95 + 0.1 * k;
    for (let j = 1; j < 6; j++) for (const w of [[0, j + 1, j], [0, j, j + 1]]) for (const c of w) {
      pos.push(...at(c));
      nor.push(0, 1, 0);
      col.push(t, t, t);
    }
  }
  const g = new BufferGeometry();
  for (const [name, list] of [['position', pos], ['normal', nor], ['color', col]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(list), 3));
  return g;
}

export function makeForm(form: Form): BufferGeometry {
  switch (form) {
    // A gable roof with its ridge along x, and a four-sided spire.
    case 'prism': return new Sculpt().add(extruded([[-0.5, 0], [0.5, 0], [0, 1]]), '#ffffff').geometry();
    case 'pyramid': {
      const g = new ConeGeometry(Math.SQRT1_2, 1, 4, 1, false, Math.PI / 4).toNonIndexed();
      g.computeVertexNormals();
      return new Sculpt().add(g, '#ffffff').geometry();
    }
    // A round roof, a little swept at the eaves.
    case 'conic': return new Sculpt().add(lathe([[0, -0.5], [0.47, -0.5], [0.5, -0.47], [0.36, -0.2], [0.17, 0.2], [0, 0.5]], 32), '#ffffff').geometry();
    // A length of branch with round ends, so that a run of them reads as one.
    case 'log': return new Sculpt().add(lathe([[0, -0.6], [0.3, -0.57], [0.47, -0.5], [0.5, -0.4], [0.5, 0.4], [0.47, 0.5], [0.3, 0.57], [0, 0.6]], 14), '#ffffff').geometry();
    case 'strand': return strandForm();
    case 'trunk': return trunkForm();
    case 'spray': return sprayForm();
    case 'puff': return puffForm();
    case 'slab': return slabForm();
    case 'bough': return boughForm();
    case 'cabinet': return new Sculpt().add(extruded(CABINET), '#ffffff').geometry();
    case 'cap': return capForm(CAP);
    case 'bell': return capForm(BELL);
    case 'parasol': return capForm(PARASOL);
    case 'bonnet': return capForm(BONNET);
    // The giant's cap: light from its gills climbs halfway up it.
    case 'dome': return capForm(CAP, true);
    case 'stem': return stemForm();
    case 'pad': return new Sculpt().add(ball(0, 12), '#ffffff').geometry();
    // A round slab with crisp edges: the caps and wall are separate, so shading breaks at the rim.
    case 'drum': return new Sculpt()
      .add(lathe([[0.5, -0.5], [0.5, 0.5]], 32), '#ffffff')
      .add(lathe([[0.5, 0.5], [0, 0.5]], 32), '#ffffff')
      .add(lathe([[0, -0.5], [0.5, -0.5]], 32), '#ffffff').geometry();
    case 'ring': return new Sculpt().add(new TorusGeometry(0.5, 0.018, 6, 36), '#ffffff', { turn: [Math.PI / 2, 0, 0] }).geometry();
    case 'tower': return towerForm();
    case 'spire': return spireForm();
    case 'desk': return deskForm();
    case 'cover': return coverForm();
    default: return rockForm(Number(form.slice(4)) + 3);
  }
}

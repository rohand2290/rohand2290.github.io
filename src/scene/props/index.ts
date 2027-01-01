import { CatmullRomCurve3, Matrix4, Quaternion, Vector3 } from 'three';
import { mix, rosePine, palette, propColors } from '../../palette';
import type { PropSpec } from '../../content/types';
import { ISO_RIGHT } from '../camera';
import { boulder, type VoxelBatch } from '../voxels';
import { BELL, BONNET, CAP, helixPoint, PARASOL, TOWER, towerWidth } from '../forms';
import type { LightRig } from '../../weather/lights';
import { bench, blossomTree, boulders, cottage, crates, lampPost, limb, lookout, path, pine, plaza, rowboat, shrubs, stringLights, vending } from './scenery';
import { readingDesk } from './readingDesk';
import { pond, stream } from './water';
import { cabinetSize, GRAPH_EDGES, GRAPH_NODES, groveShroom } from '../../world/navGrid';

export interface PropContext {
  solid: VoxelBatch;
  emissive: VoxelBatch;
  /** Shaded like `solid`, but blooms (mushroom caps lit from within). */
  glow: VoxelBatch;
  /** Foliage, which leans in the wind. */
  leaves: VoxelBatch;
  lights: LightRig;
  islandId: string;
  /** World position of the island's top center. */
  origin: Vector3;
}

type PropBuilder = (ctx: PropContext, p: Vector3, spec: PropSpec) => void;

const LEFT = ISO_RIGHT.clone().negate();
/** Horizontal direction pointing toward the viewer (into the screen's lower half). */

/**
 * Campus is Royce Hall: a long brick hall on a pale arcaded base, with two square bell towers
 * flanking a gabled entrance loggia (arches over arches, steps in front), a tall main hall behind,
 * arched windows along the wings, and a rounded apse closing the right end. The facade faces the
 * lit (+z) side. Footprint 5.9 × 2.6, centered on p (the nav grid relies on it).
 */
/** Where the cat sits on Royce Hall's middle step, relative to the building's position (x, y, z). */
export const ROYCE_CAT_SEAT: [number, number, number] = [-0.42, 0.12, 1.15];

function brickBuilding(ctx: PropContext, p: Vector3) {
  const { solid, emissive, lights } = ctx;
  const { roycWall: brick, roycRoof: roof, roycBase: stoneBase, roycShadow: dark } = propColors;
  const y0 = p.y;
  const X = (x: number) => p.x + x;
  const Z = (z: number) => p.z + z;

  const pale = mix(stoneBase, brick, 0.22), tile = mix(roof, rosePine.love, 0.1), eave = mix(roof, rosePine.overlay, 0.42);
  const lit = palette.warmLight;

  /**
   * A round-headed opening `w` wide and `h` tall on a wall facing `yaw` (0 is +z, a quarter turn is
   * +x), its foot at (x, y, z) relative to p. `frame` adds a pale surround.
   */
  const arch = (x: number, y: number, z: number, w: number, h: number, c: string, { yaw = 0, batch = solid, frame = 0, deep = 0.03 } = {}) => {
    const face = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw);
    const round = face.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2));
    const put = (b: VoxelBatch, W: number, H: number, d: number, color: string) => {
      b.push(new Matrix4().compose(new Vector3(X(x), y0 + y + (H - W / 2) / 2, Z(z)), face, new Vector3(W, H - W / 2, d)), color);
      b.of('drum').push(new Matrix4().compose(new Vector3(X(x), y0 + y + H - W / 2, Z(z)), round, new Vector3(W, d, W)), color);
    };
    if (frame) put(solid, w + frame * 2, h + frame, deep, pale);
    put(batch, w, h, deep + (frame ? 0.03 : 0), c);
  };
  /** A box between x0..x1 and z0..z1, from y to y + h (relative to p). */
  const block = (x0: number, x1: number, z0: number, z1: number, y: number, h: number, c: string) =>
    solid.standing(X((x0 + x1) / 2), y0 + y, Z((z0 + z1) / 2), x1 - x0, h, z1 - z0, c);
  /** A tiled hipped roof over x0..x1, z0..z1 on a dark eave: a gable with a half pyramid at each end. */
  const hipRoof = (x0: number, x1: number, z0: number, z1: number, y: number, rise: number) => {
    const o = 0.1;
    block(x0 - o, x1 + o, z0 - o, z1 + o, y, 0.06, eave);
    const w = x1 - x0 + 2 * o, d = z1 - z0 + 2 * o, cx = X((x0 + x1) / 2), cz = Z((z0 + z1) / 2), at = y0 + y + 0.06;
    const s = Math.min(w, d), long = Math.abs(w - d);
    for (const k of [-1, 1]) solid.of('pyramid').standing(cx + (w > d ? (k * long) / 2 : 0), at, cz + (w > d ? 0 : (k * long) / 2), s, rise, s, tile);
    const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), w > d ? 0 : Math.PI / 2);
    solid.of('prism').push(new Matrix4().compose(new Vector3(cx, at + rise / 2, cz), turn, new Vector3(long, rise, s)), tile);
    if (w > d) solid.box(cx, at + rise, cz, long + 0.08, 0.05, 0.07, eave);
    else solid.box(cx, at + rise, cz, 0.07, 0.05, long + 0.08, eave);
  };

  // Pale arcaded base under everything, with round-headed openings along the front.
  const bx0 = -2.9, bx1 = 2.2, bz0 = -1.25, bz1 = 0.65, baseH = 0.55;
  block(bx0 - 0.05, bx1, bz0, bz1 + 0.05, 0, 0.07, mix(stoneBase, dark, 0.3)); // plinth
  block(bx0, bx1, bz0, bz1, 0, baseH, stoneBase);
  for (let x = bx0 + 0.24; x < bx1 - 0.1; x += 0.3) {
    if (Math.abs(x) < 1.25) continue; // the towers and loggia stand here
    arch(x, 0.09, bz1 + 0.01, 0.17, 0.36, dark);
  }
  solid.standing(X((bx0 + bx1) / 2), y0 + baseH, Z(bz1 - 0.02), bx1 - bx0 + 0.06, 0.06, 0.1, stoneBase);

  // Wings on the base, set back to leave a terrace, each with a row of tall lit windows.
  const wz0 = -1.15, wz1 = 0.35, wingH = 1.15, wy = baseH;
  for (const [x0, x1, n] of [[-2.9, -1.15, 4], [1.15, 2.2, 2]] as const) {
    block(x0, x1, wz0, wz1, wy, wingH, brick);
    block(x0 - 0.03, x1 + 0.03, wz0 - 0.03, wz1 + 0.03, wy + 0.24, 0.05, pale); // string course
    block(x0 - 0.04, x1 + 0.04, wz0 - 0.04, wz1 + 0.04, wy + wingH - 0.07, 0.07, pale); // cornice
    hipRoof(x0, x1, wz0, wz1, wy + wingH, 0.6);
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + 0.5) * (x1 - x0 - 0.1)) / n + 0.02;
      arch(x, wy + 0.36, wz1 + 0.01, 0.2, 0.56, lit, { batch: emissive, frame: 0.045 });
      solid.standing(X(x), y0 + wy + 0.36, Z(wz1 + 0.05), 0.022, 0.54, 0.02, dark);
    }
  }
  // The far gable end of the left wing is out of sight; the back row of chimneys breaks the ridge.
  for (const x of [-2.3, -1.6]) {
    block(x - 0.09, x + 0.09, -0.85, -0.67, wy + wingH + 0.3, 0.55, brick);
    block(x - 0.12, x + 0.12, -0.88, -0.64, wy + wingH + 0.85, 0.06, pale);
  }

  // Rounded apse closing the right end, with windows round its curve under a conical roof.
  const ax = 2.2, az = -0.4;
  const drum = solid.of('drum');
  drum.standing(X(ax), y0, Z(az), 1.6, 0.07, 1.6, mix(stoneBase, dark, 0.3));
  drum.standing(X(ax), y0, Z(az), 1.52, baseH, 1.52, stoneBase);
  drum.standing(X(ax), y0 + baseH, Z(az), 1.58, 0.06, 1.58, stoneBase);
  drum.standing(X(ax), y0 + baseH, Z(az), 1.34, wingH, 1.34, brick);
  drum.standing(X(ax), y0 + wy + 0.24, Z(az), 1.4, 0.05, 1.4, pale);
  drum.standing(X(ax), y0 + wy + wingH - 0.07, Z(az), 1.42, 0.07, 1.42, pale);
  drum.standing(X(ax), y0 + wy + wingH, Z(az), 1.56, 0.06, 1.56, eave);
  solid.of('conic').standing(X(ax), y0 + wy + wingH + 0.06, Z(az), 1.54, 0.72, 1.54, tile);
  solid.of('pad').box(X(ax), y0 + wy + wingH + 0.8, Z(az), 0.12, 0.12, 0.12, eave);
  for (const yaw of [0.5, 1.2, 1.9]) {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    arch(ax + 0.67 * s, wy + 0.36, az + 0.67 * c, 0.2, 0.56, lit, { yaw, batch: emissive, frame: 0.045 });
    arch(ax + 0.76 * s, 0.09, az + 0.76 * c, 0.17, 0.36, dark, { yaw });
  }

  // Main hall rising behind the towers.
  block(-1.15, 1.15, -1.2, 0.2, 0, 2.2, brick);
  block(-1.19, 1.19, -1.24, 0.24, 2.13, 0.07, pale);
  hipRoof(-1.15, 1.15, -1.2, 0.2, 2.2, 0.66);

  // Entrance between the towers: three arches on the ground, a loggia above, a gable over both.
  const lx0 = -0.55, lx1 = 0.55, lz0 = -0.3, lz1 = 1.0;
  block(lx0, lx1, lz0, lz1, 0, 2.0, brick);
  block(lx0, lx1, lz1 - 0.02, lz1 + 0.02, 0.12, 0.78, stoneBase);
  for (const cx of [-0.36, 0, 0.36]) {
    arch(cx, 0.18, lz1 + 0.025, 0.25, 0.6, cx ? dark : lit, { batch: cx ? solid : emissive });
    arch(cx, 1.1, lz1 + 0.01, 0.23, 0.66, dark, { frame: 0.05 });
  }
  for (const cx of [-0.18, 0.18]) drum.standing(X(cx), y0 + 0.16, Z(lz1 + 0.05), 0.07, 0.5, 0.07, stoneBase);
  block(lx0 - 0.02, lx1 + 0.02, lz1 - 0.05, lz1 + 0.05, 0.92, 0.07, pale);
  block(lx0 - 0.04, lx1 + 0.04, lz0, lz1 + 0.06, 1.95, 0.07, pale);
  const gableTurn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);
  const gable = (z0: number, z1: number, w: number, h: number, y: number, c: string) =>
    solid.of('prism').push(new Matrix4().compose(new Vector3(X(0), y0 + y + h / 2, Z((z0 + z1) / 2)), gableTurn, new Vector3(z1 - z0, h, w)), c);
  gable(lz0, lz1 + 0.04, 1.14, 0.5, 2.02, brick);
  for (const s of [-1, 1]) solid.plank(new Vector3(X(s * 0.66), y0 + 2.0, Z(0.36)), new Vector3(X(0), y0 + 2.58, Z(0.36)), 1.5, 0.07, tile);
  solid.of('drum').push(new Matrix4().compose(new Vector3(X(0), y0 + 2.2, Z(lz1 + 0.05)), new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2), new Vector3(0.22, 0.04, 0.22)), pale);
  emissive.of('drum').push(new Matrix4().compose(new Vector3(X(0), y0 + 2.2, Z(lz1 + 0.075)), new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2), new Vector3(0.14, 0.03, 0.14)), lit);
  // Steps down from the arcade.
  for (let k = 0; k < 3; k++) block(-0.7 + k * 0.03, 0.7 - k * 0.03, lz1, lz1 + 0.45 - k * 0.15, 0, 0.06 + k * 0.06, stoneBase);

  // Bell towers: banded shafts, paired belfry arches, and tiled spires.
  const towerH = 3.3, tw = 0.62;
  for (const tx of [-0.86, 0.86]) {
    const tz = 0.62, h = tw / 2;
    block(tx - h - 0.04, tx + h + 0.04, tz - h - 0.04, tz + h + 0.04, 0, baseH, stoneBase);
    block(tx - h, tx + h, tz - h, tz + h, 0, towerH, brick);
    for (const by of [0.95, 1.95, 2.52]) block(tx - h - 0.03, tx + h + 0.03, tz - h - 0.03, tz + h + 0.03, by, 0.055, pale);
    for (const o of [-0.135, 0.135]) {
      arch(tx + o, 2.66, tz + h + 0.01, 0.17, 0.5, dark, { frame: 0.035 });
      arch(tx + h + 0.01, 2.66, tz + o, 0.17, 0.5, dark, { yaw: Math.PI / 2, frame: 0.035 });
    }
    arch(tx, 1.24, tz + h + 0.01, 0.15, 0.46, lit, { batch: emissive, frame: 0.035 });
    arch(tx + h + 0.01, 1.24, tz, 0.15, 0.46, dark, { yaw: Math.PI / 2, frame: 0.035 });
    block(tx - h - 0.05, tx + h + 0.05, tz - h - 0.05, tz + h + 0.05, towerH - 0.05, 0.08, pale);
    block(tx - h - 0.1, tx + h + 0.1, tz - h - 0.1, tz + h + 0.1, towerH + 0.03, 0.06, eave);
    solid.of('pyramid').standing(X(tx), y0 + towerH + 0.09, Z(tz), 0.8, 0.62, 0.8, tile);
    solid.beam(new Vector3(X(tx), y0 + towerH + 0.6, Z(tz)), new Vector3(X(tx), y0 + towerH + 0.95, Z(tz)), 0.035, eave);
    solid.of('pad').box(X(tx), y0 + towerH + 0.74, Z(tz), 0.1, 0.1, 0.1, roof);
  }

  // Light spilling from the lit upper windows of each wing, the porch and the apse.
  for (const [x, y, z, reach, k] of [[-2.05, 1.0, 1.7, 4.4, 1.7], [1.8, 1.0, 1.7, 4.2, 1.6], [0, 0.8, 2.2, 3.2, 1.1], [3.9, 1.0, -0.4, 3.6, 1.6]] as const) {
    lights.addLamp(ctx.islandId, new Vector3(X(x), y0 + y, Z(z)), reach, palette.warmLight, k);
  }
  lights.addHalo(ctx.islandId, new Vector3(p.x, p.y + 1.2, p.z + 1.2), 7, palette.warmLight, 0.07);
}

/**
 * The Lab is a little factory: a boiler tower with two striped smokestacks and a porch over its
 * door, joined to a long hall with a sawtooth roof, roll-up doors on the lit (+z) face, and lit
 * windows, a double door and a sign on the shadow (+x) face. The footprint stays 3.6 × 3.8,
 * centered on p (the nav grid and interactables rely on it).
 */
function labBuilding(ctx: PropContext, p: Vector3) {
  const { solid, emissive, lights } = ctx;
  const { labWall: wall, labRoof: roof, labTrim: trim, labStack: stack, labDoor: door } = propColors;
  const frame = propColors.cabinet;
  const y0 = p.y;

  // Hall: x from -0.4 to 1.8, z from -1.8 to 1.8.
  const hx0 = p.x - 0.4, hx1 = p.x + 1.8, hz0 = p.z - 1.8, hz1 = p.z + 1.8;
  const hw = hx1 - hx0, hcx = (hx0 + hx1) / 2;
  const wallH = 1.3;
  solid.standing(hcx, y0, p.z, hw, wallH, hz1 - hz0, wall);

  // Sawtooth roof: three teeth, each rising toward the back (-z) then dropping straight down.
  const teeth = 3, toothL = (hz1 - hz0) / teeth, rise = 0.7, slices = 6;
  for (let t = 0; t < teeth; t++) {
    const front = hz1 - t * toothL;
    for (let k = 0; k < slices; k++) {
      const h = (rise * (k + 0.5)) / slices;
      const zc = front - (k + 0.5) * (toothL / slices);
      solid.standing(hcx, y0 + wallH, zc, hw, h, toothL / slices, wall);
    }
    const a = new Vector3(hcx, y0 + wallH + 0.05, front + 0.05);
    const b = new Vector3(hcx, y0 + wallH + rise + 0.05, front - toothL);
    solid.plank(a, b, hw + 0.12, 0.1, roof);
  }

  // Roll-up loading doors on the lit face, with slats and a dark sill.
  const zf = hz1 + 0.02;
  for (let i = 0; i < 3; i++) {
    const dx = hx0 + 0.42 + i * 0.68;
    solid.standing(dx, y0, zf, 0.58, 0.86, 0.04, frame);
    solid.standing(dx, y0 + 0.04, zf + 0.02, 0.5, 0.76, 0.04, door);
    for (let s = 1; s < 6; s++) solid.box(dx, y0 + 0.04 + s * 0.127, zf + 0.045, 0.5, 0.02, 0.01, propColors.stone);
  }
  solid.standing(hcx, y0, zf + 0.08, hw - 0.2, 0.05, 0.12, propColors.labTrim);

  // Shadow face: two lit gridded windows, a double door and a sign.
  const xs = hx1 + 0.02;
  for (const wz of [p.z + 1.05, p.z + 0.05]) {
    solid.box(xs, y0 + 0.72, wz, 0.04, 0.5, 0.82, frame);
    emissive.box(xs + 0.02, y0 + 0.72, wz, 0.04, 0.42, 0.74, palette.warmLight);
    for (const oz of [-0.185, 0, 0.185]) solid.box(xs + 0.045, y0 + 0.72, wz + oz, 0.01, 0.42, 0.03, frame);
    solid.box(xs + 0.045, y0 + 0.72, wz, 0.01, 0.03, 0.74, frame);
  }
  const dz = p.z - 0.85;
  solid.standing(xs, y0, dz, 0.04, 0.78, 0.5, frame);
  solid.standing(xs + 0.02, y0, dz, 0.04, 0.7, 0.42, door);
  solid.standing(xs + 0.045, y0, dz, 0.01, 0.7, 0.02, frame);
  solid.standing(hx1 + 0.12, y0, dz, 0.24, 0.05, 0.6, trim);
  const sz = p.z - 1.45, sy = y0 + 0.82;
  solid.box(xs, sy, sz, 0.04, 0.36, 0.5, trim);
  for (const [w, dy] of [[0.36, 0.06], [0.22, -0.07]] as const) {
    solid.box(xs + 0.03, sy + dy, sz + (0.36 - w) / 2, 0.01, 0.06, w, palette.ink);
  }

  // Boiler tower: x from -1.8 to -0.4, z from -0.3 to 1.3, with a pale roof slab.
  const tx0 = p.x - 1.8, tx1 = p.x - 0.4, tz0 = p.z - 0.3, tz1 = p.z + 1.3;
  const tcx = (tx0 + tx1) / 2, tcz = (tz0 + tz1) / 2;
  const towerH = 2.3;
  solid.standing(tcx, y0, tcz, tx1 - tx0, towerH, tz1 - tz0, wall);
  solid.standing(tcx, y0 + towerH, tcz, tx1 - tx0 + 0.14, 0.14, tz1 - tz0 + 0.14, trim);

  // Two louvred vents high on the lit face, and a door under a porch.
  for (const vx of [tcx - 0.33, tcx + 0.33]) {
    solid.box(vx, y0 + 1.75, tz1 + 0.02, 0.48, 0.44, 0.04, frame);
    for (let s = 0; s < 4; s++) solid.box(vx, y0 + 1.6 + s * 0.1, tz1 + 0.05, 0.4, 0.04, 0.02, propColors.stone);
  }
  solid.standing(tcx + 0.25, y0, tz1 + 0.02, 0.38, 0.76, 0.04, frame);
  solid.standing(tcx + 0.25, y0, tz1 + 0.04, 0.3, 0.7, 0.04, door);
  emissive.box(tcx + 0.25, y0 + 0.5, tz1 + 0.07, 0.14, 0.2, 0.02, palette.warmLight);
  const porchZ = tz1 + 0.55;
  solid.standing(tcx, y0, (tz1 + porchZ) / 2, tx1 - tx0, 0.06, porchZ - tz1, frame);
  solid.standing(tcx, y0 + 1.05, (tz1 + porchZ) / 2, tx1 - tx0, 0.08, porchZ - tz1, roof);
  for (const px of [tx0 + 0.05, tx1 - 0.05]) solid.standing(px, y0, porchZ - 0.05, 0.08, 1.05, 0.08, frame);

  // Smokestacks: pale collar, a slightly tapering shaft, pale cap. Smoke rises from each.
  const roofY = towerH + 0.14;
  for (const sx of [tcx - 0.35, tcx + 0.35]) {
    const at = (y: number, W: number, h: number, c: string) => octagon(solid, sx, y0 + y, tcz, W, h, c);
    at(roofY, 0.58, 0.22, trim);
    const shaft = 2.2, steps = 6;
    for (let k = 0; k < steps; k++) at(roofY + 0.22 + (k * shaft) / steps, 0.48 - k * 0.02, shaft / steps, stack);
    const capY = roofY + 0.22 + shaft;
    at(capY, 0.48, 0.28, trim);
    lights.addSmokeSource(new Vector3(sx, y0 + capY + 0.4, tcz));
  }

  lights.addLamp(ctx.islandId, new Vector3(hx1 + 0.75, y0 + 0.85, p.z + 0.55), 4.6, palette.warmLight, 2.2);
  lights.addLamp(ctx.islandId, new Vector3(tcx + 0.25, y0 + 0.7, porchZ + 0.15), 3, palette.warmLight, 1.6);
  lights.addHalo(ctx.islandId, new Vector3(hx1 + 0.6, y0 + 0.8, p.z + 0.5), 5, palette.warmLight, 0.07);
}

function helix(ctx: PropContext, p: Vector3) {
  const { solid, emissive, glow, lights } = ctx;
  // Two strands winding round each other, one lit gold and one cool, joined by rungs in two colors.
  const foot = 0.62, one = new Vector3(1, 1, 1), at = new Vector3(p.x, p.y + foot, p.z);
  glow.of('strand').push(new Matrix4().compose(at, new Quaternion(), one), mix(mix(palette.warmLight, '#fff3c4', 0.6), rosePine.text, 0.1));
  glow.of('strand').push(new Matrix4().compose(at, new Quaternion().setFromAxisAngle(SHROOM_UP, Math.PI), one), mix(rosePine.foam, rosePine.pine, 0.42));
  const rungs = 13, rung = mix(mix(rosePine.rose, rosePine.iris, 0.5), rosePine.overlay, 0.3);
  for (let i = 0; i < rungs; i++) {
    const t = (i + 0.5) / rungs, a = helixPoint(t, 0).add(at), b = helixPoint(t, 1).add(at);
    limb(solid, [a.clone().lerp(b, 0.07), b.clone().lerp(a, 0.07)], 0.16, 0.16, rung);
  }
  solid.of('drum').standing(p.x, p.y - 0.05, p.z, 2.7, 0.27, 2.7, propColors.roof);
  solid.of('drum').standing(p.x, p.y + 0.22, p.z, 2.3, 0.2, 2.3, mix(propColors.stone, rosePine.highlightHigh, 0.25));
  emissive.of('ring').box(p.x, p.y + 0.4, p.z, 2.34, 1.2, 2.34, mix(palette.warmLight, rosePine.base, 0.25));
  lights.addLamp(ctx.islandId, new Vector3(p.x + 0.6, p.y + 2.6, p.z + 1.6), 6.4, palette.warmLight, 1.5);
  lights.addHalo(ctx.islandId, new Vector3(p.x, p.y + 3.6, p.z), 7.5, palette.warmLight, 0.3, true);
  // Sparks of gold climb beside it.
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, r = 1.35 + 0.5 * Math.abs(Math.sin(i * 7.3)), d = 0.05 + 0.05 * Math.abs(Math.sin(i * 3.1));
    lights.addTwinkle(emissive.box(p.x + Math.cos(a) * r, p.y + 0.9 + i * 0.42, p.z + Math.sin(a) * r, d, d, d, palette.warmLight), palette.warmLight, i * 4.1);
  }
}

/** Small deterministic RNG so the Grove's spots and spores land in the same place on every load. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SHROOM_UP = new Vector3(0, 1, 0);

/**
 * Builds boxes in a mushroom's own frame (origin at the foot, +y up the stem), so a whole mushroom
 * can lean as one piece.
 */
class ShroomFrame {
  private readonly turn = new Quaternion();
  constructor(private readonly frame: Matrix4) {}

  box(batch: VoxelBatch, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string, turn = 0) {
    this.turn.setFromAxisAngle(SHROOM_UP, turn);
    const m = new Matrix4().compose(new Vector3(x, y, z), this.turn, new Vector3(sx, sy, sz));
    return batch.push(this.frame.clone().multiply(m), color);
  }

  /** A flat disc `d` across, lying on a dome that falls away by `slope` toward the angle `a`. */
  lay(batch: VoxelBatch, x: number, y: number, z: number, a: number, slope: number, d: number, color: string) {
    const q = new Quaternion().setFromAxisAngle(new Vector3(Math.sin(a), 0, -Math.cos(a)), slope);
    const m = new Matrix4().compose(new Vector3(x, y, z), q, new Vector3(d, d * 0.22, d));
    return batch.push(this.frame.clone().multiply(m), color);
  }

  point(x: number, y: number, z: number) {
    return new Vector3(x, y, z).applyMatrix4(this.frame);
  }

  static at(x: number, y: number, z: number, lean: Vector3, angle: number) {
    const tilted = new Vector3(lean.x * Math.sin(angle), Math.cos(angle), lean.z * Math.sin(angle)).normalize();
    const q = new Quaternion().setFromUnitVectors(SHROOM_UP, tilted);
    return new ShroomFrame(new Matrix4().compose(new Vector3(x, y, z), q, new Vector3(1, 1, 1)));
  }
}

interface ShroomOpts {
  /** Horizontal direction the mushroom leans toward, and by how much (radians). */
  lean?: Vector3;
  angle?: number;
  /** Small mushrooms get a rounder, bell-shaped cap instead of the big flat one. */
  bell?: boolean;
  /** Or a cap shape of its own. */
  shape?: 'parasol' | 'bonnet';
  glow?: boolean;
  /** A color its cap leans toward, and how far (0 to 1). */
  tint?: string;
  tintBy?: number;
  /** The one giant: a taller dome, a beaded hem and far more light. */
  giant?: boolean;
}

/**
 * A glowing violet mushroom: a bulbous stem with a skirt, and a domed cap with a thin pale hem,
 * light spilling from the gills beneath, and flat warts on top. Small ones carry a taller bell cap.
 */
function shroom(ctx: PropContext, x: number, y: number, z: number, h: number, capW: number, seed: number, opts: ShroomOpts = {}) {
  const { emissive, solid, glow, lights } = ctx;
  const rand = seeded(seed);
  const f = ShroomFrame.at(x, y, z, opts.lean ?? LEFT, opts.angle ?? 0.05);
  const bell = !!opts.bell;

  // Stem, from a bulb in the grass to a flare under the cap.
  const foot = capW * (bell ? 0.36 : 0.32);
  f.box((opts.giant ? glow : solid).of('stem'), 0, h * 0.5, 0, foot, h, foot, '#ffffff', rand() * 6);

  // Glowing gills, then the cap over them. No two are quite the same width, height or tint.
  const outline = opts.shape === 'parasol' ? PARASOL : opts.shape === 'bonnet' ? BONNET : bell ? BELL : CAP;
  const tall = opts.shape === 'parasol' ? 0.26 : opts.shape === 'bonnet' ? 0.74 : bell ? 0.66 : opts.giant ? 0.5 : 0.42;
  const capH = capW * tall * (0.92 + rand() * 0.2);
  const y0 = h - capH * 0.14;
  f.box(emissive.of('drum'), 0, h - 0.01, 0, capW * 0.7, 0.03, capW * 0.7, propColors.shroomGill);
  // Their light catches the lip of the hem.
  f.box(emissive.of('ring'), 0, y0 + capH * 0.015, 0, capW * 0.965, capW * 0.9, capW * 0.965, mix(rosePine.iris, rosePine.highlightHigh, 0.25));
  const lean = rand() < 0.5 ? rosePine.rose : rosePine.iris, by = rand() * 0.35;
  const tint = mix('#ffffff', opts.tint ?? lean, opts.tintBy ?? by);
  f.box(glow.of(opts.giant ? 'dome' : opts.shape ?? (bell ? 'bell' : 'cap')), 0, y0 + capH / 2, 0, capW, capH, capW, tint, rand() * 6);

  // Pale warts lying flat on the dome, larger toward the crown.
  const spots = bell ? 4 : opts.giant ? 17 : 9;
  const swirl = rand() * 6;
  for (let k = 0; k < spots; k++) {
    // How far out from the middle: the giant's are spread evenly over its whole dome.
    const u = opts.giant ? 0.9 * Math.sqrt((k + 0.4) / spots) : opts.shape === 'bonnet' ? 0.55 + 0.3 * rand() : k === 0 ? 0.12 : 0.3 + 0.55 * ((k * 0.618 + rand() * 0.2) % 1);
    const a = swirl + k * 2.39996 + rand() * 0.5;
    // Find that point on the outline (listed from the hem in to the crown).
    const r = u * 0.5;
    let q = outline.length - 1;
    while (q > 5 && outline[q - 1][0] < r) q--;
    const [r1, v1] = outline[q], [r0, v0] = outline[q - 1];
    const v = v1 + ((v0 - v1) * (r - r1)) / (r0 - r1);
    const slope = Math.atan2((v1 - v0) * capH, (r0 - r1) * capW);
    const d = capW * (opts.giant ? 0.1 - 0.06 * u : 0.15 - 0.09 * u) * (0.75 + rand() * 0.5);
    f.lay(glow.of('pad'), Math.cos(a) * r * capW, y0 + v * capH, Math.sin(a) * r * capW, a, slope, d, propColors.shroomSpot);
  }

  if (opts.giant) {
    // Drops of light hang from the hem, and a pale frill rings the stem.
    for (let k = 0; k < 26; k++) {
      const a = (k / 26 + 0.05 * rand()) * Math.PI * 2, d = 0.05 + 0.1 * rand() ** 2;
      f.box(emissive.of('pad'), Math.cos(a) * capW * 0.47, y0 - 0.04 - rand() ** 2 * 0.9, Math.sin(a) * capW * 0.47, d, d * 1.5, d, propColors.shroomGill);
    }
    f.box(glow.of('bell'), 0, h * 0.7, 0, foot * 1.35, h * 0.1, foot * 1.35, mix('#ffffff', rosePine.text, 0.6));
    lights.addLamp(ctx.islandId, f.point(1.1, h * 0.35, 1.1), capW * 1.7, mix(propColors.shroomGlow, rosePine.foam, 0.45), 2.8);
    lights.addHalo(ctx.islandId, f.point(0, h * 0.95, 0), capW * 2.8, propColors.shroomGlow, 0.18);
  }
  if (opts.glow !== false) {
    // The glow lives under the cap, so it lights the stem and the grass around the foot.
    lights.addLamp(ctx.islandId, f.point(0, h * 0.72, 0), capW * 1.7 + 1, propColors.shroomGlow, 1.0);
    lights.addHalo(ctx.islandId, f.point(0, h - 0.1, 0), capW * 2.4 + 1, propColors.shroomGlow, 0.05, true);
  }
}

/** Little companions crowded round each Grove mushroom: [dx, dz, size]. Index matches GRAPH_NODES. */
const GROVE_COMPANIONS: [number, number, number][][] = [
  [[0.75, 0.4, 0.2], [-0.8, 0.15, 0.13]],
  // ProteinLens: a tight cluster at the giant's foot, like the protein clusters it finds.
  [[1.75, -0.15, 0.5], [2.15, -0.95, 0.26], [1.5, 0.55, 0.16]],
  [[0.55, 0.35, 0.12]],
  // SchemaLoom: a row of mushrooms stepping down in size, one branch of a DAG.
  [[-0.6, 0.75, 0.34], [-1.1, 1.2, 0.22], [-1.5, 1.55, 0.13]],
  // CytoFlow: a straight line of small ones running out, a pipeline.
  [[0.85, 0.15, 0.24], [1.5, 0.3, 0.24], [2.15, 0.45, 0.24]],
];
/** And its own kind of cap. */
const GROVE_CAPS: ShroomOpts['shape'][] = ['parasol', undefined, 'bonnet', undefined, 'parasol'];
/** Each cluster has its own tint, so the giant stands apart from the rest. */
const GROVE_TINTS = [rosePine.foam, rosePine.highlightHigh, rosePine.gold, rosePine.rose, rosePine.iris];

// Mycelium threads that link the mushrooms underground: the Grove's graph edges.

/** A glowing root thread from a to b, wandering a little, with short side hairs and a few sparks. */
function mycelium(ctx: PropContext, a: Vector3, b: Vector3, seed: number) {
  const { emissive, lights } = ctx;
  const rand = seeded(seed);
  const dir = b.clone().sub(a);
  const side = new Vector3(-dir.z, 0, dir.x).normalize();
  const steps = Math.max(4, Math.round(dir.length() / 0.9));
  const pts: Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const wobble = i === 0 || i === steps ? 0 : (rand() - 0.5) * 0.5;
    pts.push(a.clone().addScaledVector(dir, u).addScaledVector(side, wobble));
  }
  // One winding thread, thickest in the middle and thinning to nothing at each foot, with hairs that curl away from it.
  const line = new CatmullRomCurve3(pts).getPoints(steps * 4);
  for (let k = 0; k < line.length - 1; k++) {
    const w = 0.02 + 0.05 * Math.sin((Math.PI * (k + 0.5)) / (line.length - 1));
    emissive.plank(line[k], line[k + 1], w, 0.03, propColors.mycelium);
  }
  for (let i = 0; i < steps; i++) {
    if (i > 0 && rand() < 0.45) {
      const out = rand() < 0.5 ? -1 : 1, along = dir.clone().normalize();
      const bend = pts[i].clone().addScaledVector(side, out * 0.16).addScaledVector(along, 0.16);
      const tip = bend.clone().addScaledVector(side, out * 0.1).addScaledVector(along, 0.26);
      emissive.plank(pts[i], bend, 0.035, 0.025, propColors.mycelium);
      emissive.plank(bend, tip, 0.02, 0.025, propColors.mycelium);
    }
    if (rand() < 0.5) {
      const sp = pts[i].clone().lerp(pts[i + 1], rand());
      const idx = emissive.box(sp.x, sp.y + 0.03, sp.z, 0.09, 0.04, 0.09, propColors.spore);
      lights.addTwinkle(idx, propColors.spore, seed + i * 7);
    }
  }
}

/**
 * The Grove: five glowing mushrooms (one per graph node, the three projects among them), linked
 * by mycelium threads in the grass, with spores drifting in the air above the caps.
 */
function graphSculpture(ctx: PropContext, p: Vector3) {
  const { emissive, lights } = ctx;
  const nodes = GRAPH_NODES.map(([x, z, s]) => ({ pos: new Vector3(p.x + x, p.y, p.z + z), s }));
  GRAPH_EDGES.forEach(([a, b], i) => {
    mycelium(ctx, nodes[a].pos.clone().setY(p.y + 0.03), nodes[b].pos.clone().setY(p.y + 0.03), 101 + i * 17);
  });
  nodes.forEach((n, i) => {
    const { h, capW } = groveShroom(n.s);
    const giant = n.s > 1;
    shroom(ctx, n.pos.x, p.y, n.pos.z, h, capW, 7 + i * 13, { giant, shape: GROVE_CAPS[i], tint: GROVE_TINTS[i], tintBy: giant ? 0 : 0.5 });
    // Companions sprout from the big one's foot and lean away from it, like the reference cluster.
    GROVE_COMPANIONS[i].forEach(([dx, dz, s], k) => {
      const c = groveShroom(s);
      const out = new Vector3(dx, 0, dz).normalize();
      shroom(ctx, n.pos.x + dx, p.y, n.pos.z + dz, c.h * 0.8, c.capW * 0.55, 211 + i * 19 + k, {
        lean: out,
        angle: 0.16 + 0.12 * ((k * 0.37) % 1),
        bell: true,
        shape: GROVE_CAPS[i] === 'bonnet' ? 'bonnet' : undefined,
        glow: false,
        tint: GROVE_TINTS[i],
        tintBy: giant ? 0.25 : 0.55,
      });
    });
  });
  // Spores hanging in the air over the caps.
  const rand = seeded(9001);
  for (let k = 0; k < 46; k++) {
    const n = nodes[k % nodes.length];
    const { h } = groveShroom(n.s);
    const a = rand() * Math.PI * 2;
    const r = 0.4 + rand() * 2.2;
    const d = 0.05 + rand() * 0.05;
    const idx = emissive.box(n.pos.x + Math.cos(a) * r, p.y + 0.6 + rand() * (h + 1.4), n.pos.z + Math.sin(a) * r, d, d, d, propColors.spore);
    lights.addTwinkle(idx, propColors.spore, k * 3.7);
  }
}

/** A standalone glowing mushroom (Grove decoration). */
function mushroom(ctx: PropContext, p: Vector3, spec: PropSpec) {
  const { h, capW } = groveShroom(Number(spec.scale ?? 0.4));
  shroom(ctx, p.x, p.y, p.z, h, capW, Math.round(p.x * 13 + p.z * 7));
}

/**
 * A classic upright cabinet: cut-out side panels edged in gold, a deck that juts out with a stick
 * and buttons, a screen leaning back between the panels, and a lit marquee in the hood. The footprint stays w × d (the nav grid relies on it).
 */
function arcadeCabinet(ctx: PropContext, p: Vector3, spec: PropSpec) {
  const { solid, emissive, lights } = ctx;
  const h = Number(spec.h ?? 3);
  const { w, d } = cabinetSize(h);
  const great = h > 5;
  if (great) {
    // It stands on two stone steps that meet the floor.
    solid.standing(p.x, p.y - 0.03, p.z + 0.15, w + 1.1, 0.16, d + 1.1, propColors.tileDark);
    solid.standing(p.x, p.y + 0.13, p.z + 0.1, w + 0.6, 0.14, d + 0.6, mix(propColors.tileLight, propColors.tileDark, 0.6));
    p = p.clone().setY(p.y + 0.27);
  }
  const k = Math.max(1, h / 3.4); // the fittings grow with the great one
  const color = spec.screen === 'crt' ? palette.crtScreen : palette.warmLight;
  const { cabinetSide, cabinetFront, cabinetTrim, cabinetBezel, cabinetButton, cabinetStick } = propColors;
  const y0 = p.y, zf = p.z + d / 2;
  const shell = solid.of('cabinet');
  /** The cabinet's outline `t` wide around x, grown by `k` of its size but still standing on the ground. */
  const slice = (x: number, t: number, k: number, c: string) => shell.standing(x, y0, p.z, t, h * (1 + k), d * (1 + k * 2.4), c);

  // Two cut-out side panels with a gold strip let into their edges, and the body set in between.
  const t = 0.13;
  for (const s of [-1, 1]) {
    const x = p.x + s * (w / 2 - t / 2);
    slice(x, t, 0, cabinetSide);
    slice(x, t * 0.42, 0.012, cabinetTrim);
  }
  slice(p.x, w - 2 * t, -0.035, mix(cabinetSide, cabinetBezel, 0.35));
  // Kick panel and coin door.
  const at = (z: number, y: number) => new Vector3(p.x, y0 + y * h, p.z + z * d);
  solid.box(p.x, y0 + h * 0.17, p.z + 0.245 * d, w - 2 * t - 0.06, h * 0.27, 0.04, cabinetFront);
  solid.box(p.x, y0 + h * 0.17, p.z + 0.27 * d, w * 0.3, h * 0.15, 0.03, cabinetBezel);
  for (const s of [-1, 1]) emissive.box(p.x + s * w * 0.06, y0 + h * 0.2, p.z + 0.29 * d, 0.04, 0.07, 0.02, rosePine.love);

  /** A panel lying on the sloped face between two points of the outline, facing out. */
  const sloped = (a: Vector3, b: Vector3, wide: number, long: number, out: number, thick: number) => {
    const up = b.clone().sub(a).normalize();
    const n = new Vector3(1, 0, 0).cross(up);
    const m = new Matrix4().makeBasis(new Vector3(wide, 0, 0), up.clone().multiplyScalar(a.distanceTo(b) * long), n.clone().multiplyScalar(thick));
    return m.setPosition(a.clone().lerp(b, 0.5).addScaledVector(n, out));
  };
  // The screen leans back between the panels.
  const s0 = at(0.2, 0.5), s1 = at(0.08, 0.81);
  solid.push(sloped(s0, s1, w - 2 * t, 1, 0, 0.05), cabinetBezel);
  const back = great ? mix(color, rosePine.base, 0.72) : color;
  const idx = emissive.push(sloped(s0, s1, w - 2 * t - 0.2, 0.78, 0.035, 0.03), back);
  lights.addScreen(idx, back);
  if (great) {
    // A game of paddle and ball on the screen: two bats, a dotted net and the score.
    const on = sloped(s0, s1, 1, 0.78, 0.055, 0.03), W = w - 2 * t - 0.2;
    const dot = (x: number, y: number, sx: number, sy: number, c: string) => emissive.push(on.clone().multiply(new Matrix4().compose(new Vector3(x * W, y, 0), new Quaternion(), new Vector3(sx, sy, 1))), c);
    for (let i = 0; i < 7; i++) dot(0, -0.42 + i * 0.14, 0.05, 0.07, mix(color, rosePine.base, 0.3));
    dot(-0.41, 0.1, 0.1, 0.3, color);
    dot(0.41, -0.16, 0.1, 0.3, color);
    dot(0.17, 0.06, 0.12, 0.085, rosePine.gold);
    for (const [x, n] of [[-0.2, 2], [0.14, 3]] as const) for (let i = 0; i < n; i++) dot(x + i * 0.055, 0.36, 0.06, 0.13, rosePine.rose);
  }
  // Control deck: a stick with a ball top, and buttons.
  const deck = (x: number, u: number) => at(0.46, 0.462).lerp(at(0.22, 0.503), u).setX(p.x + x * w);
  solid.push(sloped(at(0.46, 0.462), at(0.22, 0.503), w - 2 * t, 1, 0, 0.05), mix(cabinetFront, cabinetSide, 0.4));
  const stick = deck(-0.2, 0.5);
  solid.beam(stick, stick.clone().add(new Vector3(0, 0.2 * k, 0.02)), 0.035 * k, cabinetStick);
  solid.of('pad').box(stick.x, stick.y + 0.22 * k, stick.z + 0.02, 0.12 * k, 0.12 * k, 0.12 * k, cabinetButton);
  for (const [bx, u, c] of [[0.06, 0.4, cabinetButton], [0.17, 0.62, cabinetTrim], [0.28, 0.5, rosePine.foam]] as const) {
    const b = deck(bx, u);
    solid.of('drum').box(b.x, b.y + 0.035 * k, b.z, 0.095 * k, 0.05 * k, 0.095 * k, c);
  }
  // Lit marquee in the hood.
  solid.box(p.x, y0 + h * 0.92, p.z + 0.345 * d, w - 2 * t, h * 0.09, 0.05, cabinetBezel);
  emissive.box(p.x, y0 + h * 0.92, p.z + 0.375 * d, w - 2 * t - 0.1, h * 0.062, 0.03, mix(color, rosePine.love, 0.35));
  // Side art on the panel the camera sees: a sun over two stripes.
  const xs = p.x + w / 2 + 0.006;
  const onSide = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
  if (great) INVADER.forEach((row, j) => [...row].forEach((v, i) => {
    if (v === '#') solid.box(xs, y0 + h * 0.77 - j * 0.14, p.z - d * 0.16 - (i - 5) * 0.14, 0.014, 0.14, 0.14, mix(rosePine.gold, rosePine.rose, 0.4));
  }));
  else solid.of('drum').push(new Matrix4().compose(new Vector3(xs, y0 + h * 0.66, p.z - d * 0.16), onSide, new Vector3(d * 0.4, 0.012, d * 0.4)), mix(rosePine.gold, cabinetSide, 0.3));
  for (const [y, c] of [[0.4, rosePine.love], [0.345, rosePine.gold]] as const) solid.box(xs, y0 + h * y, p.z - d * 0.12, 0.012, h * 0.035, d * 0.74, mix(c, cabinetSide, 0.35));
  const sy = y0 + h * 0.655;

  lights.addLamp(ctx.islandId, new Vector3(p.x, sy - 0.2, zf + 0.55), h > 3 ? 4.6 + (k - 1) * 2 : 3.8, color, 1.9);
  lights.addHalo(ctx.islandId, new Vector3(p.x, sy, zf + 0.5), 4.5 * k, color, 0.07);
  if (great) moonSign(ctx, new Vector3(p.x, y0 + h + 0.75, p.z - d * 0.12), w, d, h, y0, p.z);
}

const INVADER = ['..#.....#..', '...#...#...', '..#######..', '.##.###.##.', '###########', '#.#######.#', '#.#.....#.#', '...##.##...'];

/** The great cabinet's crown: a round sign rising behind its hood like a moon, with a pixel invader on it, and neon down both its sides. */
function moonSign(ctx: PropContext, c: Vector3, w: number, d: number, h: number, y0: number, z: number) {
  const { solid, emissive, lights } = ctx;
  const face = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
  const disc = (batch: VoxelBatch, dz: number, size: number, thick: number, color: string) =>
    batch.push(new Matrix4().compose(new Vector3(c.x, c.y, c.z + dz), face, new Vector3(size, thick, size)), color);
  for (const [sw, sh] of [[w * 0.98, 0.3], [w * 0.8, 0.6]] as const) solid.standing(c.x, y0 + h - 0.08, c.z - 0.12, sw, sh, 0.5, propColors.cabinetSide);
  disc(solid.of('drum'), 0, 3.9, 0.5, propColors.marqueeBody);
  disc(solid.of('drum'), 0.24, 3.5, 0.06, propColors.marqueeFace);
  disc(emissive.of('ring'), 0.3, 3.66, 2.6, rosePine.love);
  const px = 0.215;
  INVADER.forEach((row, j) => [...row].forEach((v, i) => {
    if (v === '#') emissive.box(c.x + (i - 5) * px, c.y + 1.2 - j * px, c.z + 0.3, px * 0.92, px * 0.92, 0.06, rosePine.gold);
  }));
  for (const s of [-1, 1]) emissive.of('cabinet').standing(c.x + s * (w / 2 - 0.065), y0, z, 0.06, h * 1.016, d * 1.04, mix(rosePine.love, rosePine.base, 0.6));
  lights.addLamp(ctx.islandId, new Vector3(c.x, c.y - 1, c.z + 3), 6.5, rosePine.love, 1.3);
  lights.addHalo(ctx.islandId, new Vector3(c.x, c.y, c.z + 0.4), 8, rosePine.love, 0.1);
}

function octagon(batch: VoxelBatch, x: number, y: number, z: number, W: number, h: number, color: string) {
  batch.octagon(x, y, z, W, h, color);
}

/**
 * The lighthouse: a round banded shaft on a stone footing, narrowing to a waist and flaring under a
 * railed gallery, then a framed glass lantern and a bell-cast red roof. Boulders bank up round it.
 */
function lighthouse(ctx: PropContext, p: Vector3) {
  const { solid, emissive, lights } = ctx;
  const { lighthouseWhite: white, lighthouseBand: red, lighthouseFrame: frame, lighthouseStone: stone, lighthouseRock: rockColor } = propColors;
  const S = 1.2; // as wide as the shaft (see towerWidth)
  const oct = (y: number, W: number, h: number, c: string, batch = solid) => octagon(batch, p.x, p.y + y, p.z, W * S, h, c);
  const drum = (y: number, W: number, h: number, c: string) => solid.of('drum').standing(p.x, p.y + y, p.z, W * S, h, W * S, c);

  // Two courses of stone.
  const plinth = 0.62;
  drum(0, 2.2, 0.36, stone);
  drum(0.36, 1.86, plinth - 0.36, mix(stone, white, 0.25));

  solid.of('tower').box(p.x, p.y + plinth, p.z, 1, 1, 1, '#ffffff');
  const top = plinth + TOWER.height;
  const bandH = TOWER.height / TOWER.bands;

  // Door at the foot and a lit window partway up, both on the lit (+z) face.
  const zDoor = p.z + towerWidth(0.08) / 2;
  solid.standing(p.x, p.y + plinth, zDoor - 0.06, 0.58, 1.02, 0.2, white);
  solid.standing(p.x, p.y + plinth, zDoor, 0.42, 0.88, 0.12, mix(red, rosePine.overlay, 0.35));
  solid.standing(p.x, p.y + 0.36, zDoor + 0.16, 0.56, 0.13, 0.24, stone);
  const winY = p.y + plinth + 3.5 * bandH;
  const zWin = p.z + towerWidth(0.5) / 2;
  solid.box(p.x, winY, zWin - 0.04, 0.42, 0.62, 0.14, white);
  emissive.box(p.x, winY, zWin + 0.02, 0.26, 0.46, 0.06, palette.warmLight);

  // Gallery: a white trim, the deck, and a rail on slim posts.
  drum(top, 1.62, 0.08, white);
  drum(top + 0.08, 1.92, 0.13, red);
  const deck = top + 0.21, railH = 0.42, railR = 0.89 * S;
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    solid.standing(p.x + Math.cos(a) * railR, p.y + deck, p.z + Math.sin(a) * railR, 0.045, railH, 0.045, white);
  }
  for (const k of [0.55, 1]) solid.of('ring').box(p.x, p.y + deck + railH * k, p.z, railR * 2, k === 1 ? 1.8 : 1.1, railR * 2, white);

  // Lantern room: frame ring, glowing glass, eight posts on the corners, top ring.
  oct(deck, 1.02, 0.14, frame);
  const glassY = deck + 0.14, glassH = 0.95;
  oct(glassY, 0.86, glassH, palette.warmLight, emissive);
  const postR = ((0.9 * S) / 2) / Math.cos(Math.PI / 8);
  for (let k = 0; k < 8; k++) {
    const ang = Math.PI / 8 + (k * Math.PI) / 4;
    const px = p.x + Math.cos(ang) * postR, pz = p.z + Math.sin(ang) * postR;
    solid.beam(new Vector3(px, p.y + glassY, pz), new Vector3(px, p.y + glassY + glassH, pz), 0.07, frame);
  }
  oct(glassY + glassH, 1.02, 0.08, frame);
  solid.of('spire').box(p.x, p.y + glassY + glassH + 0.06, p.z, S, S, S, '#ffffff');

  // Boulders banked against the footing (kept inside the nav footprint).
  for (const [ox, oz, s, turn, c] of [
    [-1.1, 0.5, 0.95, 0.4, stone],
    [-0.75, 1.05, 0.5, 2.1, rockColor],
    [-1.15, -0.45, 0.7, 1.1, rockColor],
    [1.05, 0.72, 0.85, 0.2, stone],
    [0.62, 1.15, 0.42, 1.4, rockColor],
    [1.2, -0.4, 0.62, 0.9, rockColor],
    [-0.3, -1.15, 0.8, 0.3, stone],
  ] as const) {
    boulder(solid, p.x + ox * 1.16, p.y, p.z + oz * 1.16, s * 1.15, turn, c, 1);
  }

  const lamp = new Vector3(p.x, p.y + glassY + glassH / 2, p.z);
  lights.addBeam(lamp);
  lights.addLamp(ctx.islandId, new Vector3(p.x, p.y + plinth + 0.6, p.z + 2.1), 4.6, palette.warmLight, 1.5);
  lights.addHalo(ctx.islandId, lamp, 6, palette.warmLight, 0.22, true);
}

/** Each island's signpost: a mauve post with a paper board, written on in little ink strokes. */
function signpost(ctx: PropContext, p: Vector3) {
  const { solid } = ctx;
  solid.standing(p.x, p.y, p.z, 0.16, 1.15, 0.16, propColors.trunk);
  solid.box(p.x, p.y + 1.25, p.z + 0.02, 0.92, 0.5, 0.1, palette.noteFrame);
  solid.box(p.x, p.y + 1.25, p.z + 0.075, 0.8, 0.38, 0.02, palette.paper);
  for (const [w, dy] of [[0.56, 0.08], [0.42, -0.06]] as const) {
    solid.box(p.x - (0.56 - w) / 2, p.y + 1.25 + dy, p.z + 0.09, w, 0.05, 0.01, palette.ink);
  }
}

/** A small lab terminal: a dark console with a green screen and a warm status light. */
function terminal(ctx: PropContext, p: Vector3) {
  const { solid, emissive, lights } = ctx;
  const shell = mix(propColors.cabinet, rosePine.iris, 0.3);
  solid.standing(p.x, p.y, p.z, 0.9, 1.25, 0.8, shell);
  solid.standing(p.x, p.y + 1.25, p.z - 0.1, 0.9, 0.35, 0.6, shell);
  const idx = emissive.box(p.x, p.y + 0.95, p.z + 0.41, 0.6, 0.38, 0.04, palette.crtScreen);
  lights.addScreen(idx, palette.crtScreen);
  emissive.box(p.x + 0.3, p.y + 1.45, p.z + 0.21, 0.1, 0.1, 0.03, palette.warmLight);
  lights.addLamp(ctx.islandId, new Vector3(p.x, p.y + 0.95, p.z + 0.85), 2.8, palette.crtScreen, 1.8);
}

const builders: Record<string, PropBuilder> = {
  signpost,
  terminal,
  'brick-building': brickBuilding,
  'lab-building': labBuilding,
  tree: blossomTree,
  path,
  'lamp-post': lampPost,
  crates,
  plaza,
  'string-lights': stringLights,
  vending,
  cottage,
  lookout,
  rowboat,
  boulders,
  bench,
  shrubs,
  puddle: pond,
  stream,
  helix,
  'graph-sculpture': graphSculpture,
  mushroom,
  'forest-tree': pine,
  'arcade-cabinet': arcadeCabinet,
  lighthouse,
  'reading-desk': readingDesk,
};

export function buildProp(ctx: PropContext, spec: PropSpec) {
  const builder = builders[spec.type];
  if (!builder) {
    console.warn(`Unknown prop type "${spec.type}" on island "${ctx.islandId}"`);
    return;
  }
  const p = new Vector3(ctx.origin.x + spec.at[0], ctx.origin.y, ctx.origin.z + spec.at[1]);
  builder(ctx, p, spec);
}


import { CircleGeometry, Euler, Group, Mesh, MeshBasicMaterial, Object3D, Quaternion, TorusGeometry, type BufferGeometry } from 'three';
import { mix, rosePine, palette, propColors } from '../palette';
import { lin } from '../scene/lighting';
import { ball, gore, lathe, Sculpt } from '../scene/sculpt';
import { withBob } from '../scene/voxels';
import type { Pose } from './animation';

/**
 * The character: a small person in a flared yellow raincoat with a peaked hood, red wellies and a
 * striped umbrella resting over one shoulder, so the face stays open to the viewer. Everything is
 * smooth and rounded. Each limb hangs from its own pivot so the poses can swing it.
 */

export const characterColors = {
  coat: palette.warmLight,
  coatShade: mix(rosePine.gold, rosePine.love, 0.3),
  lining: mix(rosePine.gold, rosePine.highlightHigh, 0.6),
  skin: mix(rosePine.rose, rosePine.gold, 0.4),
  cheek: mix(rosePine.rose, rosePine.love, 0.5),
  hair: mix(rosePine.overlay, rosePine.love, 0.12),
  pants: palette.dirtShadow,
  boots: palette.brick,
  sole: propColors.roycBase,
  eyes: palette.ink,
  canopy: mix(rosePine.love, rosePine.highlightHigh, 0.28),
  canopyPale: mix(rosePine.rose, rosePine.text, 0.35),
  canopyUnder: mix(rosePine.love, rosePine.overlay, 0.55),
  handle: mix(rosePine.rose, rosePine.overlay, 0.7),
};

function pivot(parent: Object3D, x: number, y: number, z: number): Group {
  const g = new Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

/** The hood: a shell open at the front, drawn up and back into a soft peak. */
function hoodShell(): BufferGeometry {
  const g = ball(0.98, 28).rotateX(Math.PI / 2 - 0.08); // the opening faces +z, tipped up a touch
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = Math.max(0, y * 1.5 - z * 0.9 - 0.32) ** 2 * 1.5;
    p.setXYZ(i, x * (1 - k * 0.7), y + k * 0.5, z - k * 0.42);
  }
  g.computeVertexNormals();
  return g;
}

/** Overall size: about door height next to the buildings. */
const SIZE = 0.86;
const HIP = 0.46;
const SHOULDER = 0.52;
const NECK = 0.62;
const HAND = -0.44;
/** Forward raise of the umbrella arm while walking (radians). */
const UMBRELLA_RAISE = 0.34;

const turn = new Euler();
const wanted = new Quaternion();

export class CharacterModel {
  /** Placed at the character's feet; set its position from the controller. */
  readonly root = new Group();
  /** Turns to face the walking direction. */
  readonly yaw: Group;
  private readonly body: Group;
  private readonly torso: Group;
  private readonly chest: Mesh;
  private readonly head: Group;
  private readonly legL: Group;
  private readonly legR: Group;
  private readonly armL: Group;
  private readonly armR: Group;
  private readonly umbrella: Group;
  private readonly canopy: Group;
  readonly shadow: Mesh;

  constructor() {
    const c = characterColors;
    this.yaw = pivot(this.root, 0, 0, 0);
    this.yaw.scale.setScalar(SIZE);
    // Rolls side to side at the feet (balance) and bobs while walking.
    this.body = pivot(this.yaw, 0, 0, 0);

    // Legs hang from the hips: trousers into tall wellies with a pale sole.
    this.legL = pivot(this.body, 0.17, HIP, 0);
    this.legR = pivot(this.body, -0.17, HIP, 0);
    for (const leg of [this.legL, this.legR]) {
      new Sculpt()
        .add(lathe([[0.11, -0.3], [0.12, 0.05]], 12), c.pants)
        .add(lathe([[0.115, -0.44], [0.12, -0.24], [0.15, -0.17], [0.15, -0.14], [0.1, -0.14]], 14), c.boots)
        .add(ball(), c.boots, { at: [0, -0.375, 0.07], size: [0.26, 0.19, 0.38] })
        .add(ball(), c.sole, { at: [0, -0.43, 0.06], size: [0.28, 0.07, 0.42] })
        .build(leg);
    }

    // Coat: narrow shoulders flaring to a wide hem. Pivots at the hips so a flinch hunches it.
    this.torso = pivot(this.body, 0, HIP, 0);
    const coat = new Sculpt()
      .add(lathe([[0.3, -0.1], [0.47, -0.13], [0.49, -0.1], [0.47, -0.02]], 24), c.coatShade, { size: [1, 1, 0.86] })
      .add(lathe([[0.47, -0.02], [0.41, 0.16], [0.34, 0.36], [0.27, 0.52], [0.18, 0.63], [0, 0.66]], 24), c.coat, { size: [1, 1, 0.86] })
      .add(lathe([[0.02, -0.12], [0.3, -0.1]], 24), c.lining, { turn: [Math.PI, 0, 0], at: [0, -0.22, 0], size: [1, 1, 0.86] });
    // A placket down the front, and three round toggles.
    for (const [y, z] of [[0.42, 0.275], [0.24, 0.335], [0.06, 0.385]] as const) {
      coat.add(ball(0, 10), c.eyes, { at: [0, y, z], size: [0.075, 0.075, 0.05] });
    }
    for (const s of [-1, 1]) coat.add(ball(0, 12), c.coatShade, { at: [s * 0.25, 0.1, 0.3], size: [0.17, 0.05, 0.08], turn: [0, s * 0.6, 0] }); // pockets
    this.chest = coat.build(this.torso);

    // Head: a round face with a fringe, inside the peaked hood.
    this.head = pivot(this.torso, 0, NECK, 0);
    const head = new Sculpt()
      .add(ball(0, 24), c.skin, { at: [0, 0.32, 0.03], size: [0.7, 0.66, 0.66] })
      .add(ball(0, 20), c.hair, { at: [0.03, 0.48, 0.05], size: [0.66, 0.4, 0.62], turn: [0.12, 0, -0.14] })
      .add(hoodShell(), c.coat, { at: [0, 0.34, -0.03], size: [0.88, 0.86, 0.86] })
      .add(new TorusGeometry(0.363, 0.04, 8, 28), c.coatShade, { at: [0, 0.36, 0.215], turn: [-0.08, 0, 0], size: [1, 0.98, 1] });
    for (const s of [-1, 1]) {
      head
        .add(ball(0, 12), c.eyes, { at: [s * 0.135, 0.29, 0.345], size: [0.085, 0.125, 0.05], turn: [0, s * 0.3, 0] })
        .add(ball(0, 8), c.sole, { at: [s * 0.135 + 0.018, 0.32, 0.372], size: [0.026, 0.032, 0.02] })
        .add(ball(0, 10), c.cheek, { at: [s * 0.215, 0.2, 0.3], size: [0.11, 0.065, 0.05], turn: [0, s * 0.6, 0] });
    }
    head.build(this.head);

    // Arms hang from the shoulders: sleeves widening to a cuff, then hands. The right one holds the umbrella.
    this.armL = pivot(this.torso, 0.27, SHOULDER, 0);
    this.armR = pivot(this.torso, -0.27, SHOULDER, 0);
    for (const arm of [this.armL, this.armR]) {
      new Sculpt()
        .add(lathe([[0.06, -0.4], [0.125, -0.41], [0.135, -0.36], [0.115, -0.2], [0.1, 0], [0.06, 0.07], [0, 0.08]], 14), c.coat)
        .add(ball(0, 12), c.skin, { at: [0, HAND, 0], size: [0.17, 0.17, 0.17] })
        .build(arm);
    }

    // Umbrella: pivots at the right hand; the canopy spins on the shaft for the idle twirl.
    this.umbrella = pivot(this.armR, 0, HAND, 0);
    new Sculpt()
      .add(lathe([[0.022, -0.13], [0.022, 1.68]], 8), c.handle)
      .add(new TorusGeometry(0.05, 0.024, 8, 14, Math.PI), c.handle, { at: [0, -0.13, 0.05], turn: [Math.PI, Math.PI / 2, 0] })
      .build(this.umbrella);
    this.canopy = pivot(this.umbrella, 0, 1.25, 0);
    const canopy = new Sculpt();
    for (let k = 0; k < 8; k++) {
      canopy.add(gore(k, 8, 0.94, 0.46), k % 2 ? c.canopyPale : c.canopy);
      canopy.add(gore(k, 8, 0.94, 0.46, true), c.canopyUnder);
    }
    canopy.add(lathe([[0.035, 0.42], [0.02, 0.56], [0, 0.57]], 8), c.handle);
    canopy.build(this.canopy);

    // A soft contact shadow so the character sits on the grass.
    this.shadow = new Mesh(
      new CircleGeometry(0.42, 24),
      withBob(new MeshBasicMaterial({ color: lin(palette.ink), transparent: true, opacity: 0.36, depthWrite: false })),
    );
    this.shadow.rotation.set(-Math.PI / 2, 0, Math.atan2(0.5, 0.6));
    this.shadow.position.y = 0.025;
    this.shadow.renderOrder = 2;
    this.root.add(this.shadow);
  }

  /** The shadow stays on the ground under a jump, and tightens as the character rises. */
  setHop(hop: number) {
    const k = 1 - 0.4 * Math.min(1, hop);
    // Drawn out a little away from the sun, and farther off the higher the jump.
    this.shadow.position.set(0.12 + hop * 0.5, 0.025 - hop, -0.1 - hop * 0.42);
    this.shadow.scale.set(k * 1.3, k * 0.9, 1);
  }

  apply(p: Pose) {
    this.body.position.y = p.bob;
    this.body.rotation.z = p.roll;
    this.body.scale.set(1 + p.squash * 0.55, 1 - p.squash, 1 + p.squash * 0.55);
    this.legL.position.y = HIP + p.liftL;
    this.legR.position.y = HIP + p.liftR;
    this.legL.rotation.x = -p.legL;
    this.legR.rotation.x = -p.legR;
    // On the rope the feet come in to one line.
    this.legL.position.x = 0.17 * (1 - 0.65 * p.stance);
    this.legR.position.x = -0.17 * (1 - 0.65 * p.stance);
    this.torso.rotation.x = p.torsoPitch;
    this.chest.scale.y = p.breathe;
    this.head.position.y = NECK * p.breathe;
    this.head.rotation.x = p.headPitch;

    // As the umbrella tilts out for balance, the right arm swings out sideways with it.
    const out = p.umbrellaTilt / (Math.PI / 2);
    this.armR.rotation.x = -(UMBRELLA_RAISE * (1 - out) + p.armR);
    this.armR.rotation.z = -0.72 - 0.58 * out;
    // The shaft holds its own angle whatever the arm does: resting back over the shoulder, or
    // straight out to the side on the rope.
    wanted.setFromEuler(turn.set(-(0.34 + p.drag) * (1 - out), 0, p.umbrellaTilt - 0.05 * (1 - out)));
    this.umbrella.quaternion.copy(this.armR.quaternion).invert().multiply(wanted);
    this.canopy.rotation.y = p.umbrellaSpin;
    // The free arm hangs off the flare of the coat, and goes out the other way when balancing.
    this.armL.rotation.x = -p.armL;
    this.armL.rotation.z = 0.42 + out * 0.75;
  }
}

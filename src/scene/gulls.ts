import { Group, Vector3 } from 'three';
import { propColors } from '../palette';
import { ball, lathe, Sculpt, wingPanel } from './sculpt';

/**
 * Seagulls circling the lighthouse: little rounded gulls (white body, grey-violet wings, gold beak, dark wingtips)
 * that glide round the lamp in wide banked loops, now and then breaking into a few wingbeats.
 * Each gull faces +x in its own frame, with wings spread along ±z.
 */

interface Wing {
  inner: Group;
  outer: Group;
  side: number;
}

interface Gull {
  root: Group;
  wings: Wing[];
  radius: number;
  height: number;
  speed: number;
  phase: number;
  /** Offsets the flap bursts so the gulls don't beat in unison. */
  flapPhase: number;
}

function buildGull(): { root: Group; wings: Wing[] } {
  const { gullBody: white, gullWing: wingTop, gullTip: tip, gullBeak: beak } = propColors;
  const root = new Group();
  const body = new Group();
  root.add(body);

  // A teardrop body laid along x, a round head, a wedge of tail.
  new Sculpt()
    .add(lathe([[0, -0.36], [0.05, -0.3], [0.1, -0.1], [0.115, 0.06], [0.08, 0.2], [0, 0.27]], 14), white, { turn: [0, 0, -Math.PI / 2] })
    .add(ball(0, 14), white, { at: [0.25, 0.05, 0], size: [0.19, 0.17, 0.16] })
    .add(lathe([[0.032, 0], [0.02, 0.09], [0, 0.13]], 8), beak, { at: [0.32, 0.035, 0], turn: [0, 0, -Math.PI / 2 - 0.12] })
    .add(ball(0, 8), tip, { at: [0.29, 0.075, 0.068], size: [0.03, 0.03, 0.02] })
    .add(ball(0, 8), tip, { at: [0.29, 0.075, -0.068], size: [0.03, 0.03, 0.02] })
    .add(ball(0, 10), white, { at: [-0.36, 0.01, 0], size: [0.24, 0.03, 0.17] })
    .build(body);

  const wings: Wing[] = [];
  for (const side of [-1, 1]) {
    // Inner panel hinges at the shoulder; outer panel hinges at the inner panel's tip.
    const flip = side < 0 ? Math.PI : 0;
    // Panels are built along +z; the far side is turned over, so its chord is mirrored back.
    const panel = (len: number, c0: number, c1: number, sweep: number, thick: number) => {
      const g = wingPanel(len, c0, c1, sweep, thick);
      return flip ? g.rotateX(Math.PI) : g;
    };
    const inner = new Group();
    inner.position.set(0.05, 0.04, side * 0.06);
    body.add(inner);
    new Sculpt().add(panel(0.44, 0.25, 0.2, -0.05, 0.03), wingTop).build(inner);
    const outer = new Group();
    outer.position.set(0.05, 0, side * 0.44);
    inner.add(outer);
    new Sculpt()
      .add(panel(0.4, 0.2, 0.11, 0.13, 0.022), wingTop)
      .add(panel(0.2, 0.11, 0.015, 0.1, 0.012), tip, { at: [-0.13, 0, side * 0.4] })
      .build(outer);
    wings.push({ inner, outer, side });
  }
  return { root, wings };
}

export class Gulls {
  readonly group = new Group();
  private readonly gulls: Gull[] = [];
  private placedStill = false;

  /** `center` is the lighthouse lamp; gulls loop around, above the roof. */
  constructor(private readonly center: Vector3, count = 3) {
    for (let i = 0; i < count; i++) {
      const { root, wings } = buildGull();
      root.scale.setScalar(1.55 + (i % 2) * 0.25);
      this.group.add(root);
      this.gulls.push({
        root,
        wings,
        radius: 3.4 + i * 0.9,
        height: 4.9 + i * 0.75, // high enough that even the near side of the loop clears the lamp
        speed: 0.36, // all alike, so they keep their distance round the loop
        phase: (i * Math.PI * 2) / count,
        flapPhase: i * 2.3,
      });
    }
  }

  /** Returns true if anything moved. With `still`, gulls hold a gliding pose in place. */
  update(t: number, still: boolean): boolean {
    if (still) {
      if (this.placedStill) return false;
      this.placedStill = true;
      for (const g of this.gulls) this.pose(g, g.phase, 0, 0.24);
      return true;
    }
    this.placedStill = false;
    for (const g of this.gulls) {
      const angle = g.phase + t * g.speed + 0.18 * Math.sin(t * 0.23 + g.flapPhase);
      const bob = Math.sin(t * 0.7 + g.phase * 2) * 0.25;
      // Mostly gliding with a slight dihedral; every so often a short burst of wingbeats.
      const burst = Math.max(0, Math.sin(t * 0.45 + g.flapPhase) - 0.55) / 0.45;
      const flap = burst * Math.sin(t * 11 + g.flapPhase) * 0.7;
      this.pose(g, angle, bob, 0.24 + flap);
    }
    return true;
  }

  private pose(g: Gull, angle: number, bob: number, wingLift: number) {
    const dir = Math.sign(g.speed);
    g.root.position.set(
      this.center.x + Math.cos(angle) * g.radius,
      this.center.y + g.height + bob,
      this.center.z + Math.sin(angle) * g.radius,
    );
    // Face along the circle (the tangent), banked into the turn.
    g.root.rotation.set(0, 0, 0);
    g.root.rotation.order = 'YXZ';
    g.root.rotation.y = -angle - (dir * Math.PI) / 2;
    g.root.rotation.x = dir * 0.32;
    for (const w of g.wings) {
      w.inner.rotation.x = -w.side * wingLift;
      w.outer.rotation.x = w.side * (0.3 - wingLift * 0.8); // tips droop: the wing is a soft arch
    }
  }
}

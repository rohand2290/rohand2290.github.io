import { Color, Group, Vector3 } from 'three';
import { propColors } from '../palette';
import { pivot } from './creatureParts';
import { ball, Sculpt } from './sculpt';

/**
 * A little clownfish-style fish that lives in a puddle: every several seconds it leaps out in a
 * short arc across the water, tail flicking, and drops back in. Each leap splashes on the way out
 * and on the way in. The fish faces +x in its own frame.
 */

const JUMP_TIME = 0.9;
/** Half the length of a leap, as a share of the pond's radius: it always lands back in the water. */
const SPAN = 0.4;

interface SplashTarget {
  splash(pos: Vector3): void;
}

function buildFish(): { root: Group; tail: Group } {
  const { fishBody: body, fishStripe: stripe, fishEye: eye } = propColors;
  const gold = new Color(body), pale = new Color(stripe);
  const root = new Group();
  // Rings of the ball run across the body, so the bands painted on it have clean edges.
  const trunk = ball(0, 24).rotateZ(Math.PI / 2);
  new Sculpt()
    .add(trunk, (p) => (Math.abs(p.x - 0.2) < 0.07 || Math.abs(p.x + 0.22) < 0.07 ? pale : gold), { size: [0.3, 0.16, 0.11] })
    .add(ball(0, 12), body, { at: [-0.01, 0.075, 0], size: [0.15, 0.08, 0.025], turn: [0, 0, -0.25] })
    .add(ball(0, 12), body, { at: [-0.01, -0.07, 0], size: [0.1, 0.06, 0.025], turn: [0, 0, 0.3] })
    .add(ball(0, 10), eye, { at: [0.11, 0.022, 0.032], size: [0.028, 0.03, 0.016] })
    .add(ball(0, 10), eye, { at: [0.11, 0.022, -0.032], size: [0.028, 0.03, 0.016] })
    .build(root);
  const tail = pivot(root, -0.13, 0, 0);
  const fin = new Sculpt();
  for (const s of [-1, 1]) fin.add(ball(0, 12), body, { at: [-0.055, s * 0.035, 0], size: [0.13, 0.065, 0.022], turn: [0, 0, -s * 0.6] });
  fin.build(tail);
  return { root, tail };
}

export class PuddleFish {
  readonly group: Group;
  private readonly tail: Group;
  private readonly period: number;
  private readonly offset: number;
  private lastJump = -1;
  private inWater = true;
  private heading = 0;
  private readonly tmp = new Vector3();

  /** `center` is the puddle surface, `r` its radius. */
  constructor(private readonly center: Vector3, private readonly r: number, private readonly ripples: SplashTarget, seed: number) {
    const { root, tail } = buildFish();
    root.scale.setScalar(1.25);
    root.visible = false;
    this.group = root;
    this.tail = tail;
    this.period = 5.5 + (seed % 3) * 1.3;
    this.offset = seed * 2.1;
  }

  update(t: number, still: boolean): boolean {
    if (still) {
      const was = this.group.visible;
      this.group.visible = false;
      return was;
    }
    const cycle = (t + this.offset) / this.period;
    const n = Math.floor(cycle);
    const u = ((cycle - n) * this.period) / JUMP_TIME; // 0 → 1 during the leap
    if (u > 1) {
      if (!this.inWater) {
        this.inWater = true;
        this.splashAt(1);
      }
      this.group.visible = false;
      return false;
    }
    if (n !== this.lastJump) {
      // A fresh leap in a new direction; splash where it breaks the surface.
      this.lastJump = n;
      this.heading = (n * 2.39996 + this.offset) % (Math.PI * 2);
      this.inWater = false;
      this.splashAt(0);
    }
    const span = this.r * SPAN;
    const h = 0.5 + this.r * 0.15;
    const x = (u * 2 - 1) * span;
    const y = 4 * h * u * (1 - u) - 0.08;
    const dir = this.tmp.set(Math.cos(this.heading), 0, Math.sin(this.heading));
    this.group.visible = true;
    this.group.position.set(this.center.x + dir.x * x, this.center.y + y, this.center.z + dir.z * x);
    this.group.rotation.order = 'YZX';
    this.group.rotation.y = -this.heading;
    // Nose follows the arc: up on the way out, down on the way in.
    this.group.rotation.z = Math.atan2(4 * h * (1 - 2 * u), 2 * span);
    this.tail.rotation.y = Math.sin(t * 22) * 0.45;
    this.tail.rotation.z = (u - 0.5) * -0.9; // the tail follows the curve of the leap
    return true;
  }

  private splashAt(u: number) {
    const x = (u * 2 - 1) * this.r * SPAN;
    const dir = this.tmp.set(Math.cos(this.heading), 0, Math.sin(this.heading));
    this.ripples.splash(new Vector3(this.center.x + dir.x * x, this.center.y + 0.02, this.center.z + dir.z * x));
  }
}

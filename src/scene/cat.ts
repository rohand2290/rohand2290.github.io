import { Group, Mesh, Vector3 } from 'three';
import { propColors } from '../palette';
import { blob, pivot, spike } from './creatureParts';

/**
 * A ginger cat sitting on the Royce Hall steps: upright chest with a pale bib, front legs
 * together, haunches tucked, tail curled round. It swishes its tail, blinks, flicks an ear now
 * and then, and every few seconds turns its head to look somewhere else. Faces +z in its own frame.
 */

export class StepCat {
  readonly group = new Group();
  private readonly head: Group;
  private readonly tail: Group;
  private readonly tailTip: Group;
  private readonly ears: Group[] = [];
  private readonly eyes: Mesh[] = [];
  private headYaw = 0;
  private placedStill = false;

  /** `at` is the top of the step the cat sits on; `facing` is its yaw (0 faces +z). */
  constructor(at: Vector3, facing: number) {
    const { catFur: fur, catCream: cream, catEye: eye, catNose: nose } = propColors;
    const g = this.group;
    g.position.copy(at);
    g.rotation.y = facing;
    g.scale.setScalar(1.7);

    // Haunches and back paws.
    blob(g, fur, 0, 0.065, -0.03, 0.22, 0.18, 0.26);
    for (const s of [-1, 1]) blob(g, cream, s * 0.07, 0.015, 0.05, 0.05, 0.03, 0.07);
    // Upright chest with a cream bib.
    blob(g, fur, 0, 0.17, 0.04, 0.17, 0.25, 0.16);
    blob(g, cream, 0, 0.17, 0.085, 0.11, 0.17, 0.09);
    // Front legs and paws.
    for (const s of [-1, 1]) {
      blob(g, fur, s * 0.035, 0.07, 0.09, 0.055, 0.17, 0.055);
      blob(g, cream, s * 0.035, 0.015, 0.105, 0.045, 0.03, 0.06);
    }

    // Head on a neck pivot so it can turn.
    const head = pivot(g, 0, 0.27, 0.07);
    blob(head, fur, 0, 0.03, 0, 0.19, 0.155, 0.155);
    blob(head, cream, 0, 0.005, 0.06, 0.09, 0.06, 0.05); // muzzle
    blob(head, nose, 0, 0.024, 0.085, 0.022, 0.016, 0.01);
    for (const s of [-1, 1]) {
      this.eyes.push(blob(head, eye, s * 0.036, 0.04, 0.069, 0.034, 0.038, 0.016));
      const ear = pivot(head, s * 0.045, 0.09, -0.01);
      ear.rotation.z = -s * 0.18;
      spike(ear, fur, 0, 0.012, 0, 0.075, 0.085, 0.045);
      spike(ear, cream, 0, 0.008, 0.013, 0.042, 0.055, 0.025);
      this.ears.push(ear);
    }
    this.head = head;

    // Tail: curls out behind and round to one side, with a cream tip.
    const tail = pivot(g, 0.04, 0.03, -0.12);
    blob(tail, fur, 0.04, 0, -0.03, 0.14, 0.05, 0.05);
    const tip = pivot(tail, 0.09, 0, -0.04);
    blob(tip, fur, 0.04, 0, 0.02, 0.12, 0.048, 0.048);
    blob(tip, cream, 0.09, 0, 0.04, 0.055, 0.045, 0.045);
    this.tail = tail;
    this.tailTip = tip;
  }

  update(t: number, dt: number, still: boolean): boolean {
    if (still) {
      if (this.placedStill) return false;
      this.placedStill = true;
      this.head.rotation.y = 0;
      this.tail.rotation.y = 0.3;
      this.tailTip.rotation.y = 0.6;
      for (const e of this.eyes) e.scale.y = 0.038;
      return true;
    }
    this.placedStill = false;

    // A slow, lazy swish.
    this.tail.rotation.y = 0.3 + Math.sin(t * 1.3) * 0.35;
    this.tailTip.rotation.y = 0.6 + Math.sin(t * 1.3 - 0.8) * 0.5;

    // Look around: hold each gaze a few seconds, ease between them.
    const gazes = [0, 0.55, -0.45, 0.2, -0.15];
    const target = gazes[Math.floor(t / 3.7) % gazes.length];
    this.headYaw += (target - this.headYaw) * (1 - Math.exp(-dt * 5));
    this.head.rotation.y = this.headYaw;
    this.head.rotation.z = Math.sin(t * 0.6) * 0.05;

    // Blink every ~4s.
    const blink = (t % 4.2) < 0.13;
    for (const e of this.eyes) e.scale.y = blink ? 0.005 : 0.038;

    // An ear twitch now and then.
    const flick = (t % 6.1) < 0.18 ? 0.5 : 0;
    this.ears[1].rotation.x = -flick;
    return true;
  }
}

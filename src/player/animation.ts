import { FLINCH_TIME, RUN_MULT } from './controller';

/**
 * Pose math for the character. Pure numbers in, joint angles out, so it can be tested and
 * reused by any renderer. Angles are radians; positive leg/arm pitch swings forward.
 */

export type AnimMode = 'idle' | 'walk' | 'bridge' | 'read';

export interface AnimInput {
  mode: AnimMode;
  /** Seconds since load (drives breathing). */
  t: number;
  /** Seconds spent in the current mode (drives the idle umbrella twirl). */
  modeTime: number;
  /** Strides taken, so the walk cycle matches the ground. */
  gait: number;
  /** Eased speed: 0 standing, 1 walking, RUN_MULT at a full run. */
  pace: number;
  /** In the air: 1 at takeoff, 0 at the top of the jump, -1 at the landing. Null on the ground. */
  rise: number | null;
  /** Seconds since the last landing. */
  landed: number;
  /** How sharply the character is turning, radians still to go. */
  turn: number;
  /** Seconds of flinch left (0 when not flinching). */
  flinch: number;
  /** Side-to-side roll from balancing on a bridge, radians (0 on the grass). */
  sway: number;
  reducedMotion: boolean;
  /** 1 = full detail; 0 = phones under load: no breathing, no twirl, smaller swings. */
  detail: number;
  /** While reading: head tilt toward the sign (negative looks up). */
  look?: number;
}

export interface Pose {
  legL: number;
  legR: number;
  armL: number;
  armR: number;
  /** How far each foot is picked up. */
  liftL: number;
  liftR: number;
  /** Flattening of the whole body on landing (negative stretches it, in the air). */
  squash: number;
  /** How far the umbrella trails back in the wind of a run. */
  drag: number;
  /** Vertical bounce of the whole body. */
  bob: number;
  /** Torso y-scale for breathing. */
  breathe: number;
  /** Forward lean of the torso (a flinch hunches forward). */
  torsoPitch: number;
  /** Head tilt: negative looks up. */
  headPitch: number;
  /** Whole-body roll (balance sway on bridges). */
  roll: number;
  /** 0 = feet hip-width apart, 1 = one foot in front of the other on the rope. */
  stance: number;
  /** Umbrella tilt from upright: 0 overhead, π/2 held straight out to the side. */
  umbrellaTilt: number;
  /** Spin of the canopy around its shaft (the idle twirl). */
  umbrellaSpin: number;
}

const TWIRL_EVERY = 7.5;
const TWIRL_TIME = 0.9;

const smooth = (x: number) => x * x * (3 - 2 * x);

export function computePose(a: AnimInput): Pose {
  const pose: Pose = {
    legL: 0, legR: 0, liftL: 0, liftR: 0, squash: 0, drag: 0, armL: 0, armR: 0, bob: 0, breathe: 1,
    torsoPitch: 0, headPitch: 0, roll: 0, stance: 0, umbrellaTilt: 0, umbrellaSpin: 0,
  };
  const live = !a.reducedMotion;
  const detail = Math.max(0, Math.min(1, a.detail));

  // Walk cycle: one full swing per two strides, tied to distance so feet don't slide.
  // On a bridge the steps are quicker and shorter, heel to toe.
  const phase = a.gait * Math.PI;
  const go = Math.min(1, a.pace), run = Math.max(0, Math.min(1, (a.pace - 1) / (RUN_MULT - 1)));
  if (a.mode === 'walk' || (a.mode === 'idle' && go > 0.02)) {
    // Eased by speed, so the legs swing up into a walk and settle out of it. A run leans in,
    // reaches farther, picks the feet up and springs off the ground between steps.
    const swing = (0.62 + 0.55 * run) * (0.6 + 0.4 * detail) * go;
    const s = Math.sin(phase), c = Math.cos(phase);
    pose.legL = s * swing;
    pose.legR = -pose.legL;
    pose.liftL = Math.max(0, c) * (0.07 + 0.13 * run) * go;
    pose.liftR = Math.max(0, -c) * (0.07 + 0.13 * run) * go;
    pose.armL = -pose.legL * (0.9 + 0.4 * run);
    pose.armR = 0.08; // umbrella hand stays steady
    if (live) {
      pose.bob = Math.abs(c) * (0.05 + 0.13 * run) * go;
      pose.torsoPitch = (0.06 + 0.3 * run) * go;
      pose.headPitch = -pose.torsoPitch * 0.6;
      pose.drag = (0.06 + 0.5 * run) * go + 0.03 * Math.sin(phase * 2) * go;
      pose.roll = (0.045 + 0.03 * run) * s * go;
    }
  } else if (a.mode === 'bridge') {
    // Heel to toe: short, careful steps; the free arm and the umbrella go out for balance.
    const swing = 0.22;
    pose.legL = Math.sin(phase) * swing;
    pose.legR = -pose.legL;
    pose.stance = 1;
    pose.umbrellaTilt = Math.PI / 2 - 0.25;
    pose.bob = live ? Math.abs(Math.sin(phase)) * 0.02 : 0;
  } else if (a.mode === 'read') {
    pose.headPitch = a.look ?? -0.38;
    pose.armR = 0.08;
  }

  if (live && a.rise !== null) {
    // Up with a stretch and one knee forward; down with the feet reaching and the free arm out.
    const fall = Math.max(0, -a.rise);
    pose.legL = 0.5 - 0.4 * fall;
    pose.legR = -0.35 + 0.3 * fall;
    pose.liftL = 0.1 * (1 - fall);
    pose.liftR = 0.05 * (1 - fall);
    pose.armL = 0.5 + 0.7 * fall;
    pose.squash = -0.09 * Math.min(1, Math.abs(a.rise) + 0.2);
    pose.drag = -0.18 * a.rise;
    pose.headPitch += 0.12 * fall;
  } else if (live && a.landed < 0.6) {
    // Sinks into the landing, then springs back just past upright.
    const k = Math.sin(Math.min(1, a.landed / 0.06) * (Math.PI / 2)) * Math.exp(-a.landed * 6) * Math.cos(a.landed * 11);
    pose.squash = 0.36 * k;
    pose.stance = -0.9 * Math.max(0, k); // feet apart
    pose.torsoPitch += 0.16 * k;
    pose.drag += 0.2 * k;
  }

  if (live) {
    pose.roll += a.sway - Math.max(-0.16, Math.min(0.16, a.turn * 0.14 * go));
    if (a.mode !== 'walk' && detail > 0) {
      // Gentle breathing.
      pose.breathe = 1 + 0.025 * Math.sin(a.t * 2.2) * detail;
    }
    if (a.mode === 'idle' && detail > 0.5) {
      // Every few seconds of standing still, a quick twirl of the umbrella.
      const k = a.modeTime % TWIRL_EVERY;
      const start = TWIRL_EVERY - TWIRL_TIME;
      if (k > start) pose.umbrellaSpin = smooth((k - start) / TWIRL_TIME) * Math.PI * 2;
    }
  }

  // Flinch: a fast hunch in, slower ease back out.
  if (a.flinch > 0 && live) {
    const u = 1 - a.flinch / FLINCH_TIME; // 0 → 1 over the flinch
    const k = u < 0.2 ? smooth(u / 0.2) : 1 - smooth((u - 0.2) / 0.8);
    pose.torsoPitch += 0.32 * k;
    pose.headPitch += 0.25 * k;
    pose.bob -= 0.08 * k;
    pose.armL -= 0.5 * k;
    pose.umbrellaTilt *= 1 - 0.4 * k; // pull the umbrella in closer
  }
  return pose;
}

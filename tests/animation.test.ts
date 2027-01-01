import { describe, expect, it } from 'vitest';
import { computePose, type AnimInput } from '../src/player/animation';
import { RUN_MULT } from '../src/player/controller';

const at = (over: Partial<AnimInput>): AnimInput => ({
  mode: 'walk', t: 1, modeTime: 0, gait: 0.5, pace: 1, rise: null, landed: 10, turn: 0, flinch: 0, sway: 0, reducedMotion: false, detail: 1, ...over,
});

describe('computePose', () => {
  it('leans and reaches farther at a run than at a walk', () => {
    const walk = computePose(at({})), run = computePose(at({ pace: RUN_MULT }));
    expect(run.legL).toBeGreaterThan(walk.legL);
    expect(run.torsoPitch).toBeGreaterThan(walk.torsoPitch);
  });

  it('settles out of a walk as the pace eases to nothing', () => {
    expect(computePose(at({ mode: 'idle', pace: 0.3 })).legL).toBeGreaterThan(0);
    expect(computePose(at({ mode: 'idle', pace: 0 })).legL).toBe(0);
  });

  it('stretches in the air, sinks on landing and comes to rest', () => {
    expect(computePose(at({ rise: 1 })).squash).toBeLessThan(0);
    expect(computePose(at({ landed: 0.05 })).squash).toBeGreaterThan(0.05);
    expect(Math.abs(computePose(at({ landed: 0.7 })).squash)).toBe(0);
  });

  it('keeps the body still under reduced motion', () => {
    for (const over of [{ pace: RUN_MULT }, { rise: 0.5 }, { landed: 0.05 }]) {
      const p = computePose(at({ ...over, reducedMotion: true }));
      expect([p.bob, p.squash, p.torsoPitch, p.drag].every((v) => v === 0)).toBe(true);
    }
  });
});

import { Crossing } from '../world/bridgeCrossing';
import type { BridgeEnd, IslandGraph, RouteLeg } from '../world/graph';
import { nearestInteractable, type Interactable } from '../world/interactables';
import type { Cell, NavGrid, Point3 } from '../world/navGrid';
import { findGridPath } from '../world/pathfinding';
import { StateMachine } from './stateMachine';

/** Walking speed on the grass, in world units (voxels) per second. */
export const WALK_SPEED = 4;
/** Distance between footfalls (half a walk cycle): walking, at a full run, and on a bridge. */
export const STRIDE = 0.58;
export const RUN_STRIDE = 0.98;
export const BRIDGE_STRIDE = 0.6;
/** How long the lightning flinch lasts, in seconds. */
export const FLINCH_TIME = 0.5;
/** A fade out and back in (Skip walking, and crossings under reduced motion). */
export const FADE_TIME = 0.36;
/** Holding Shift (or pushing the joystick all the way) multiplies walking speed by this. */
export const RUN_MULT = 1.8;
/** How quickly free movement picks up speed and bleeds it off, in world units per second². */
export const ACCEL = 24;
export const DECEL = 18;
/** Jump launch speed and gravity (world units/s and /s²): a hop just under one voxel high. */
export const JUMP_SPEED = 6.4;
export const GRAVITY = 22;
/** Half the character's width for free movement; each corner of this box must stand on open grass. */
const FOOT = 0.22;

export type PlayerEventOut = { type: 'footfall'; island: string; x: number; y: number; z: number; landed?: boolean };

/**
 * Turns screen-space input (x right, y up, each -1..1) into a grid step. The camera looks down
 * the classic isometric angle, so screen up is world (-x, -z) and screen right is world (+x, -z).
 * The result is snapped to one of 8 directions, or (0, 0) if there is no input.
 */
export function screenToGrid(sx: number, sy: number): [number, number] {
  const vx = sx - sy;
  const vz = -sx - sy;
  const len = Math.hypot(vx, vz);
  if (len < 0.2) return [0, 0];
  // sin(22.5°): beyond this a component counts, so the 8 directions split the circle evenly.
  const T = 0.3827;
  return [Math.abs(vx / len) > T ? Math.sign(vx) : 0, Math.abs(vz / len) > T ? Math.sign(vz) : 0];
}

/**
 * Continuous version of screenToGrid for free movement: screen-space input to a world x/z
 * direction, keeping the joystick's magnitude (capped at 1) so a light push walks slowly.
 */
export function screenToWorld(sx: number, sy: number): [number, number] {
  const vx = sx - sy;
  const vz = -sx - sy;
  const len = Math.hypot(vx, vz);
  if (len < 1e-6) return [0, 0];
  const mag = Math.min(1, Math.hypot(sx, sy));
  return [(vx / len) * mag, (vz / len) * mag];
}

interface Trip {
  legs: RouteLeg[];
  /** 'auto' = a nav button sent us (autoTraveling); 'walk' = a click somewhere. */
  mode: 'auto' | 'walk';
  onArrive?: () => void;
}

/**
 * The character's game logic: where it is, where it's going, and which state it's in.
 * No three.js here, so all of it can run in unit tests.
 */
export class PlayerController {
  readonly sm = new StateMachine();
  cell: Cell;
  readonly pos: Point3;
  /** Rotation about world y, in radians; 0 faces +z. */
  facing = 0;
  /** Total distance walked; drives the walk cycle so feet never slide. */
  distance = 0;
  /** Counts down from FLINCH_TIME after a lightning flash. */
  flinch = 0;
  /** The bridge being crossed, if any. */
  crossing: Crossing | null = null;
  /** True while actually stepping along a bridge (false when paused mid-bridge). */
  crossingMoving = false;
  /** No sway or wobble, and crossings become a short fade, under reduced motion. */
  reducedMotion = false;
  /** What the character is reading, while in the reading state. */
  reading: Interactable | null = null;

  /** Height of the current jump above the ground, and its vertical speed. 0 / 0 when grounded. */
  hop = 0;
  private hopVel = 0;
  /** Footfalls so far, with the part of a stride under way: drives the walk cycle. */
  gait = 0;
  /** Ground velocity (world x/z) while moving freely under held keys or the joystick. */
  readonly vel = { x: 0, z: 0 };
  /** Held input as a world x/z direction (magnitude 0–1). */
  private input: [number, number] = [0, 0];
  private running = false;
  private path: Cell[] = [];
  private trip: Trip | null = null;
  private step: { from: Point3; to: Point3; target: Cell; prev: Cell; t: number; len: number } | null = null;
  private fade: { t: number; action: () => void; fired: boolean } | null = null;
  private events: PlayerEventOut[] = [];

  constructor(
    readonly grid: NavGrid,
    start: Cell,
    readonly graph: IslandGraph | null = null,
    readonly things: Interactable[] = [],
  ) {
    this.cell = start;
    this.pos = { ...grid.center(start) };
  }

  get island(): string {
    return this.cell.island;
  }

  get moving(): boolean {
    return this.step !== null || this.speed > 0.05;
  }

  /** Current free-movement ground speed. */
  get speed(): number {
    return Math.hypot(this.vel.x, this.vel.z);
  }

  /** Off the ground mid-jump. */
  /** Speed over the ground, where 1 is a walk and RUN_MULT a full run. */
  get pace(): number {
    return this.trip || this.crossing ? (this.moving || this.crossingMoving ? 1 : 0) : Math.max(this.speed / WALK_SPEED, this.step ? 1 : 0);
  }

  /** How a jump is going: 1 at takeoff, 0 at the top, -1 at the landing. */
  get rise(): number | null {
    return this.airborne ? this.hopVel / JUMP_SPEED : null;
  }

  get airborne(): boolean {
    return this.hop > 0 || this.hopVel > 0;
  }

  /** On the way somewhere (a click or a nav button), including any bridges in between. */
  get traveling(): boolean {
    return this.trip !== null;
  }

  /** 0 = clear, 1 = fully faded out. */
  get fadeLevel(): number {
    if (!this.fade) return 0;
    const half = FADE_TIME / 2;
    return this.fade.t < half ? this.fade.t / half : Math.max(0, 1 - (this.fade.t - half) / half);
  }

  /** The bridge end the character is standing at (for the "Cross to …" prompt), if any. */
  get bridgeHere(): BridgeEnd | null {
    if (!this.graph || this.crossing || this.step || this.fade) return null;
    return this.graph.endsAt(this.cell)[0] ?? null;
  }

  /** The sign or object within reading range, if any (for the "E Read" hint). */
  get nearby(): Interactable | null {
    if (this.crossing || this.fade) return null;
    return nearestInteractable(this.things, this.cell.island, this.pos);
  }

  /** Curve position (0–1) on the bridge being crossed, or null when on the grass. */
  get bridgeT(): number | null {
    return this.crossing ? this.crossing.sample().t : null;
  }

  /** Roll from balancing; 0 off the bridges. */
  get sway(): number {
    return this.crossing ? this.crossing.balance.roll : 0;
  }

  // ---------- Commands ----------

  /** Held movement keys or joystick, in screen space. Any input takes over from a trip. */
  setInput(sx: number, sy: number, run = false) {
    this.input = screenToWorld(sx, sy);
    this.running = run;
    if (this.input[0] || this.input[1]) {
      if (this.trip) this.interrupt();
      this.path = [];
    }
  }

  /** Stops auto-travel or a click trip where it is (any key does this). */
  interrupt() {
    if (!this.trip) return;
    const auto = this.trip.mode === 'auto';
    this.trip = null;
    this.path = [];
    if (auto) {
      this.sm.send('interrupt');
      // Mid-bridge, the character stays on the rope and waits for keys.
      if (this.crossing) this.sm.send('enterBridge');
    }
    if (this.crossing) this.crossing.auto = false;
  }

  /**
   * Go to a cell anywhere in the archipelago, crossing bridges on the way.
   * mode 'auto' (nav buttons) ends in the reading state; 'walk' (clicks) ends idle.
   */
  travelTo(target: Cell, mode: 'auto' | 'walk', onArrive?: () => void): boolean {
    if (this.fade) return false;
    const goal = this.grid.nearestWalkable(target);
    if (!goal) return false;
    // Mid-bridge, plan from wherever the current crossing lands.
    const from = this.crossing ? this.crossing.to.head : this.step ? this.step.target : this.cell;
    const legs: RouteLeg[] | null = this.graph
      ? this.graph.planRoute(from, goal)
      : from.island === goal.island
        ? [{ kind: 'walk', to: goal }]
        : null;
    if (!legs) return false;
    if (this.crossing) this.crossing.auto = true;
    this.reading = null;
    this.path = [];
    this.trip = { legs, mode, onArrive };
    if (mode === 'auto') this.sm.send('travel');
    else if (this.sm.state === 'reading') this.sm.send('move');
    return true;
  }

  /** Click-to-move. Same island: a grid path. Another island: a trip over the bridges. */
  walkTo(target: Cell, onArrive?: () => void): boolean {
    return this.travelTo(target, 'walk', onArrive);
  }

  /**
   * Skip walking: fade out, appear at `target`, fade back in. `onArrive` runs while the screen
   * is faded, so a note can open as the world comes back.
   */
  teleport(target: Cell, onArrive?: () => void, faceToward?: { x: number; z: number }) {
    const goal = this.grid.nearestWalkable(target);
    if (!goal) return;
    this.trip = null;
    this.path = [];
    this.startFade(() => {
      this.crossing = null;
      this.step = null;
      this.vel.x = this.vel.z = 0;
      this.cell = goal;
      Object.assign(this.pos, this.grid.center(goal));
      if (faceToward) this.facing = Math.atan2(faceToward.x - this.pos.x, faceToward.z - this.pos.z);
      if (this.sm.state === 'onBridge') this.sm.send('exitBridge');
      if (this.sm.state === 'autoTraveling') this.sm.send('interrupt');
      if (this.sm.state === 'walking') this.sm.send('stop');
      onArrive?.();
    });
  }

  /** Walk out across a bridge. `auto` keeps going to the far side without holding a key. */
  startCrossing(end: BridgeEnd, auto: boolean): boolean {
    if (!this.graph || this.crossing || this.fade || !this.sm.can('enterBridge')) return false;
    this.path = [];
    this.step = null;
    this.vel.x = this.vel.z = 0;
    this.hop = this.hopVel = 0;
    this.sm.send('enterBridge');
    if (this.reducedMotion) {
      // Reduced motion: no tightrope walk, just a short fade to the far side.
      const far = this.graph.opposite(end);
      this.startFade(() => {
        this.cell = far.head;
        Object.assign(this.pos, this.grid.center(far.head));
        this.facing = Math.atan2(-far.out.x, -far.out.z);
        this.sm.send('exitBridge');
        if (!this.trip && !(this.input[0] || this.input[1])) this.sm.send('stop');
      });
      return true;
    }
    this.crossing = new Crossing(this.graph, end, auto);
    const d = this.crossing.direction;
    this.facing = Math.atan2(d.x, d.z);
    return true;
  }

  /**
   * E / Enter. On a bridge: carry on across. At a bridge end: cross. Near a sign or object:
   * read it (returns it so the page can open its note).
   */
  interact(): { kind: 'cross' } | { kind: 'resume' } | { kind: 'read'; thing: Interactable } | null {
    if (this.fade) return null;
    if (this.crossing) {
      this.crossing.auto = true;
      return { kind: 'resume' };
    }
    const end = this.bridgeHere;
    if (end && this.startCrossing(end, true)) return { kind: 'cross' };
    const thing = this.nearby;
    if (thing && this.startReading(thing)) return { kind: 'read', thing };
    return null;
  }

  /** Face a sign or object and look at it. */
  startReading(thing: Interactable): boolean {
    if (this.crossing) return false;
    if (this.sm.state !== 'reading' && !this.sm.send('read')) {
      // Arriving from auto-travel goes straight into reading.
      if (!this.sm.send('arrive')) return false;
    }
    this.trip = null;
    this.path = [];
    this.reading = thing;
    this.facing = Math.atan2(thing.x - this.pos.x, thing.z - this.pos.z);
    return true;
  }

  /** The note closed. */
  stopReading() {
    this.reading = null;
    this.sm.send('closeRead');
  }

  /** Space: a little hop. Works standing or walking on the grass, not on bridges or mid-fade. */
  jump(): boolean {
    if (this.crossing || this.fade || this.airborne) return false;
    if (this.trip) this.interrupt();
    if (this.sm.state === 'reading') this.stopReading();
    this.hopVel = this.reducedMotion ? JUMP_SPEED * 0.6 : JUMP_SPEED;
    return true;
  }

  /** Lightning flashed: a quick hunch, and out on a bridge one big wobble. */
  startle() {
    this.flinch = FLINCH_TIME;
    if (this.crossing && this.crossing.sample().onRope > 0) this.crossing.balance.kick();
  }

  drainEvents(): PlayerEventOut[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  // ---------- Per frame ----------

  update(dt: number) {
    this.sm.tick(dt);
    this.flinch = Math.max(0, this.flinch - dt);
    if (this.fade) {
      this.updateFade(dt);
      return;
    }
    if (this.crossing) {
      this.updateCrossing(dt);
      return;
    }
    this.updateHop(dt);
    // Held keys or the joystick (or momentum left over from them): free movement off the grid.
    if (!this.trip && (this.input[0] || this.input[1] || this.speed > 0)) {
      this.freeMove(dt);
      return;
    }
    let budget = dt * WALK_SPEED;
    // Walk in a loop so a long frame can finish one step and start the next without stalling.
    for (let guard = 0; guard < 4 && budget > 1e-6; guard++) {
      if (!this.step && !this.beginStep()) break;
      budget = this.advance(budget);
    }
    if (!this.step && !this.crossing && !this.fade) this.settle();
  }

  private startFade(action: () => void) {
    this.fade = { t: 0, action, fired: false };
  }

  private updateFade(dt: number) {
    const f = this.fade!;
    f.t += dt;
    if (!f.fired && f.t >= FADE_TIME / 2) {
      f.fired = true;
      f.action();
    }
    if (f.t >= FADE_TIME) this.fade = null;
  }

  /** Standing still with nothing queued: finish a trip, or just stop. */
  private settle() {
    if (this.path.length || (this.trip && this.trip.legs.length)) return;
    if (this.trip) {
      const { mode, onArrive } = this.trip;
      this.trip = null;
      if (mode === 'auto') this.sm.send('arrive');
      else if (this.sm.state === 'walking') this.sm.send('stop');
      onArrive?.();
      return;
    }
    if (this.sm.state === 'walking') this.sm.send('stop');
  }

  /** Takes the next leg of the current trip. Returns true if it produced a path to walk. */
  private nextLeg(): boolean {
    const trip = this.trip!;
    const leg = trip.legs.shift()!;
    if (leg.kind === 'walk') {
      const path = findGridPath(this.grid, this.cell, leg.to);
      if (!path) {
        this.trip = null;
        return false;
      }
      this.path = path;
      return path.length > 0;
    }
    if (leg.end.head.i !== this.cell.i || leg.end.head.j !== this.cell.j || leg.end.island !== this.cell.island) {
      this.trip = null; // knocked off course; give up quietly
      return false;
    }
    this.startCrossing(leg.end, true);
    return false;
  }

  /** Picks the next cell from the path or the trip. Returns false if standing still. */
  private beginStep(): boolean {
    // Pull legs off the trip until one gives us somewhere to walk (or starts a crossing).
    while (!this.path.length && this.trip && this.trip.legs.length && !this.crossing && !this.fade) {
      if (this.nextLeg()) break;
    }
    if (!this.path.length) return false;
    const next = this.path[0];
    const di = next.i - this.cell.i;
    const dj = next.j - this.cell.j;
    if (Math.abs(di) > 1 || Math.abs(dj) > 1 || !this.grid.canStep(this.cell, di, dj)) {
      this.path = [];
      this.trip = null;
      return false;
    }
    this.path.shift();
    this.facing = Math.atan2(di, dj);
    const target = { island: this.cell.island, i: this.cell.i + di, j: this.cell.j + dj };
    const from = { ...this.pos };
    const to = this.grid.center(target);
    this.step = { from, to, target, prev: this.cell, t: 0, len: Math.hypot(to.x - from.x, to.z - from.z) };
    if (this.sm.state === 'reading') {
      this.reading = null;
    }
    this.sm.send('move');
    return true;
  }

  /**
   * A bridge leaving from near here in roughly direction (dx, dz), if any. Free movement can stand
   * anywhere in a cell, so "at the head" means within reach of the head cell's center.
   */
  private bridgeToward(dx: number, dz: number): BridgeEnd | null {
    if (!this.graph) return null;
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) return null;
    for (const end of this.graph.endsOn(this.cell.island)) {
      const c = this.grid.center(end.head);
      if (Math.hypot(c.x - this.pos.x, c.z - this.pos.z) > 0.9) continue;
      if ((end.out.x * dx + end.out.z * dz) / len > 0.55) return end;
    }
    return null;
  }

  private updateHop(dt: number) {
    if (!this.airborne) return;
    this.hopVel -= GRAVITY * dt;
    this.hop += this.hopVel * dt;
    if (this.hop <= 0) {
      this.hop = 0;
      this.hopVel = 0;
      // Landing counts as a footfall: a thud on the grass, a splash in a puddle.
      this.events.push({ type: 'footfall', island: this.cell.island, x: this.pos.x, y: this.pos.y, z: this.pos.z, landed: true });
    }
  }

  /** Every corner of the character's foot box is on open grass of the current island. */
  private standable(x: number, z: number): boolean {
    for (const ox of [-FOOT, FOOT]) {
      for (const oz of [-FOOT, FOOT]) {
        const c = this.grid.cellAt(this.cell.island, x + ox, z + oz);
        if (!c || !this.grid.walkable(c)) return false;
      }
    }
    return true;
  }

  /**
   * Movement under held input: speed eases toward the target (walk or run) instead of snapping,
   * the character slides along walls and props one axis at a time, and pushing off the island
   * edge where a bridge starts steps out onto it.
   */
  private freeMove(dt: number) {
    // A grid step in progress (from a trip that just got interrupted) carries its speed over.
    if (this.step) {
      const s = this.step;
      if (s.len > 0 && this.speed === 0) {
        this.vel.x = ((s.to.x - s.from.x) / s.len) * WALK_SPEED;
        this.vel.z = ((s.to.z - s.from.z) / s.len) * WALK_SPEED;
      }
      this.step = null;
    }
    const [ix, iz] = this.input;
    const hasInput = ix !== 0 || iz !== 0;
    const max = WALK_SPEED * (this.running ? RUN_MULT : 1);
    const tx = ix * max;
    const tz = iz * max;
    if (this.reducedMotion) {
      this.vel.x = tx;
      this.vel.z = tz;
    } else {
      // Less grip in the air: a jump keeps most of its momentum.
      const grip = this.airborne ? 0.35 : 1;
      const rate = (hasInput ? ACCEL : DECEL) * grip * dt;
      const dx = tx - this.vel.x;
      const dz = tz - this.vel.z;
      const d = Math.hypot(dx, dz);
      if (d <= rate) {
        this.vel.x = tx;
        this.vel.z = tz;
      } else {
        this.vel.x += (dx / d) * rate;
        this.vel.z += (dz / d) * rate;
      }
    }

    if (hasInput) {
      // Turning toward the stick, not the slide, reads as more responsive.
      this.facing = Math.atan2(ix, iz);
      if (this.sm.state === 'reading') this.reading = null;
    }

    const sx = this.vel.x * dt;
    const sz = this.vel.z * dt;
    const x0 = this.pos.x;
    const z0 = this.pos.z;
    let blocked = false;
    if (sx !== 0) {
      if (this.standable(x0 + sx, z0)) this.pos.x += sx;
      else {
        this.vel.x = 0;
        blocked = true;
      }
    }
    if (sz !== 0) {
      if (this.standable(this.pos.x, z0 + sz)) this.pos.z += sz;
      else {
        this.vel.z = 0;
        blocked = true;
      }
    }
    const moved = Math.hypot(this.pos.x - x0, this.pos.z - z0);
    this.cell = this.grid.cellAt(this.cell.island, this.pos.x, this.pos.z) ?? this.cell;
    this.pos.y = this.grid.center(this.cell).y;

    if (blocked && hasInput && !this.airborne) {
      const end = this.bridgeToward(ix, iz);
      if (end) {
        this.cell = end.head;
        this.startCrossing(end, false);
        return;
      }
    }

    if (moved > 1e-5) {
      this.sm.send('move');
      this.addDistance(moved);
    } else {
      this.vel.x = this.vel.z = 0;
      if (this.sm.state === 'walking') this.sm.send('stop');
    }
  }

  private updateCrossing(dt: number) {
    const c = this.crossing!;
    const [di, dj] = this.input;
    let along: -1 | 0 | 1 = 0;
    if (di || dj) {
      const d = c.direction;
      const dot = (d.x * di + d.z * dj) / Math.hypot(di, dj);
      along = dot > 0.3 ? 1 : dot < -0.3 ? -1 : 0;
    }
    const before = c.s;
    const done = c.update(dt, along, this.reducedMotion);
    const sample = c.sample();
    this.pos.x = sample.p.x;
    this.pos.y = sample.p.y;
    this.pos.z = sample.p.z;
    const moved = c.s - before;
    this.crossingMoving = moved !== 0;
    if (moved !== 0) {
      const d = c.direction;
      const sign = moved > 0 ? 1 : -1;
      this.facing = Math.atan2(d.x * sign, d.z * sign);
      this.addDistance(Math.abs(moved));
    }
    if (done) {
      const end = done === 'far' ? c.to : c.from;
      this.cell = end.head;
      Object.assign(this.pos, this.grid.center(end.head));
      this.crossing = null;
      this.crossingMoving = false;
      this.vel.x = this.vel.z = 0;
      this.sm.send('exitBridge');
      // Walked back to where we started: whatever trip was planned no longer applies.
      if (done === 'near') this.trip = null;
      if (!this.trip && !(this.input[0] || this.input[1])) this.sm.send('stop');
    }
  }

  /** Moves along the current step. Returns the distance budget left over. */
  private advance(budget: number): number {
    const s = this.step!;
    const remaining = s.len * (1 - s.t);
    const move = Math.min(budget, remaining);
    s.t = s.len > 0 ? Math.min(1, s.t + move / s.len) : 1;
    this.pos.x = s.from.x + (s.to.x - s.from.x) * s.t;
    this.pos.z = s.from.z + (s.to.z - s.from.z) * s.t;
    this.pos.y = s.to.y;
    this.addDistance(move);
    if (s.t >= 1) {
      this.cell = s.target;
      this.step = null;
    }
    return budget - move;
  }

  private addDistance(d: number) {
    // Steps lengthen with speed, so a run is long strides and not a flurry of short ones.
    const run = Math.max(0, Math.min(1, (this.pace - 1) / (RUN_MULT - 1)));
    const before = Math.floor(this.gait);
    this.distance += d;
    if (this.airborne) return; // no steps in the air
    this.gait += d / (this.crossing ? BRIDGE_STRIDE : STRIDE + (RUN_STRIDE - STRIDE) * run);
    if (Math.floor(this.gait) > before) {
      this.events.push({ type: 'footfall', island: this.cell.island, x: this.pos.x, y: this.pos.y, z: this.pos.z });
    }
  }
}

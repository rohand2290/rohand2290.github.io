import {
  BufferAttribute,
  BufferGeometry,
  ColorManagement,
  DoubleSide,
  LinearSRGBColorSpace,
  Mesh,
  NoBlending,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { WorldSpec } from '../content/types';
import { LightRig } from '../weather/lights';
import { Rain, type RainMode } from '../weather/rain';
import { IsoCamera, ISO_RIGHT, ISO_UP, screenPlaneBounds, type ScreenRect } from './camera';
import { BridgeDip, buildBridges, type BridgeRecord } from './bridges';
import { findDips, growFoliage } from './foliage';
import { findTrails, MAX_TRAILS, toLines, TRAIL_HALF, trailPieces, type Trail } from '../world/trails';
import { Petals } from './petals';
import { Puffs } from './puffs';
import { buildMotes } from './motes';
import { BLOSSOM_CROWN, layStones } from './props/scenery';
import { Gulls } from './gulls';
import { PuddleFish } from './fish';
import { StepCat } from './cat';
import { ROYCE_CAT_SEAT } from './props';
import { BookPages } from './props/readingDesk';
import { buildIsland, type IslandRecord } from './islands';
import { TerrainBatch } from './terrain';
import { bakeLighting, emissiveMaterial, islandBobAt, litMaterial, MAX_DIPS, MAX_ISLANDS, placeShafts, setLightingTier, setMood, world as shared } from './lighting';
import { isForm, VoxelBatch, type Shape } from './voxels';
import { Waterfalls } from './waterfall';
import { PostFx } from './postfx';
import { Sky } from './sky';

// Palette hexes go in as they are; the shaders convert to linear light and back (see lighting.ts).
ColorManagement.enabled = false;

export type WeatherMode = 'storm' | 'drizzle' | 'clear';

export interface WorldOptions {
  canvas: HTMLCanvasElement;
  spec: WorldSpec;
  isPhone: boolean;
  reducedMotion: boolean;
  /** The part of the screen not covered by UI, optionally leaving room for the open note. */
  freeRect: (withNote: boolean) => ScreenRect;
}

function corners(r: IslandRecord): Vector3[] {
  const { min, max } = r.bounds;
  const out: Vector3[] = [];
  for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) out.push(new Vector3(x, y, z));
  return out;
}

function makeBolt() {
  const mesh = new Mesh(
    new BufferGeometry(),
    new ShaderMaterial({
      vertexShader: 'attribute float aAcross; varying float vA; void main() { vA = aAcross; gl_Position = vec4(position.xy, 0.9999, 1.0); }',
      fragmentShader: `uniform vec3 uFlashColor; uniform float uFlash; varying float vA;
void main() { float k = 1.0 - abs(vA); gl_FragColor = vec4(uFlashColor * (k * k * 0.8 + smoothstep(0.55, 0.75, k) * 5.0), min(1.0, uFlash * 2.0) * smoothstep(0.0, 0.7, k)); }`,
      uniforms: { uFlash: shared.uFlash, uFlashColor: shared.uFlashColor },
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -50;
  mesh.visible = false;
  return mesh;
}

/** Mushroom caps, which shade as one dome and glow from within. */
const CAPS = new Set<Shape>(['cap', 'bell', 'parasol', 'bonnet', 'dome']);

export class World {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly iso = new IsoCamera();
  readonly lights = new LightRig();
  readonly rain: Rain;
  readonly islands = new Map<string, IslandRecord>();
  /** Bridges in the same order as spec.bridges, with the curve the character walks. */
  readonly bridges: BridgeRecord[];
  readonly bridgeDip: BridgeDip;
  readonly sky: Sky;
  /** Bloom, tilt-shift and tone mapping. ?fx=off skips the first two, as do frames that stay slow. */
  readonly fx: PostFx;
  /** Called once if a phone stays under 30fps even after the rain is at its thinnest. */
  onStillSlow: (() => void) | null = null;
  private slowChecks = 0;
  /** Called every frame after the camera moves; the HTML layer re-projects labels here. */
  onFrame: (() => void) | null = null;

  private readonly opts: WorldOptions;
  private reduced: boolean;
  private last = performance.now();
  private start = performance.now();
  private frameTimes: number[] = [];
  private perfCheckAt = performance.now() + 3000;
  private fitScale = 24;
  private dirty = true;
  private readonly updaters: ((t: number, dt: number) => boolean)[] = [];
  /** The point the camera eases toward while following the character. */
  private followTarget: Vector3 | null = null;
  /** Look-ahead offset (world units) added to the follow target, eased so starts and stops stay smooth. */
  private readonly lead = new Vector3();
  private readonly leadGoal = new Vector3();
  /** Each island's float: how far it rises and falls (world units), its period (s) and phase. */
  private readonly floats: { amp: number; period: number; phase: number }[] = [];
  private readonly waterfalls: Waterfalls;
  private hasFollowed = false;
  private readonly camVel = { x: 0, y: 0 };
  /** Dust, grass and drops from the character's feet. */
  readonly puffs = new Puffs();
  private readonly dips: [number, number, number][];
  private readonly worn: Trail[];
  private readonly bolt = makeBolt();

  constructor(opts: WorldOptions) {
    this.opts = opts;
    this.reduced = opts.reducedMotion;
    // Very large or dense screens are drawn a little below native; the difference isn't visible.
    const area = Math.max(1, window.innerWidth * window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, opts.isPhone ? 1.75 : 2, Math.max(1, Math.sqrt(5.2e6 / area)));
    this.renderer = new WebGLRenderer({
      canvas: opts.canvas,
      alpha: false,
      antialias: false, // the scene is drawn to a buffer that does its own
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(dpr);
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    this.renderer.setClearColor(0x000000, 1);
    setLightingTier(opts.isPhone);
    setMood(false);
    placeShafts(opts.spec.islands);
    opts.spec.islands.slice(0, MAX_ISLANDS).forEach((spec, i) => {
      const [x, y, z] = spec.position;
      shared.uIslands.value[i].set(x, z, spec.footprint / 2 + 1, 0);
      shared.uTops.value[i] = y;
      this.lights.islandIndex.set(spec.id, i);
    });

    const solid = new VoxelBatch();
    const emissive = new VoxelBatch();
    const glow = new VoxelBatch();
    const leaves = new VoxelBatch();
    const terrain = new TerrainBatch();
    const byId = new Map(opts.spec.islands.map((s) => [s.id, s]));
    for (const spec of opts.spec.islands) {
      // Keep the rim low where bridges land so the planks meet the grass cleanly.
      const bridgeAngles = opts.spec.bridges.flatMap((b) => {
        const other = b.from === spec.id ? byId.get(b.to) : b.to === spec.id ? byId.get(b.from) : undefined;
        if (!other) return [];
        return [Math.atan2(other.position[2] - spec.position[2], other.position[0] - spec.position[0])];
      });
      this.islands.set(spec.id, buildIsland(spec, solid, emissive, glow, leaves, this.lights, terrain, bridgeAngles));
    }
    this.bridges = buildBridges(opts.spec.bridges, new Map(opts.spec.islands.map((s) => [s.id, s])), solid);

    // Waterfalls add their spring stones to the solid batch, so they go in before it's built.
    this.waterfalls = new Waterfalls(opts.spec.islands, this.islands, this.lights, solid);
    const trails = findTrails(opts.spec);
    this.worn = [...trails.values()].flat();
    trailPieces(trails).slice(0, MAX_TRAILS).forEach((piece, i) => shared.uTrails.value[i].set(...piece));
    const dips = findDips(opts.spec, trails);
    this.dips = dips;
    dips.slice(0, MAX_DIPS).forEach((d, i) => shared.uDips.value[i].set(...d, 0));
    for (const spec of opts.spec.islands) layStones(spec, trails.get(spec.id) ?? [], solid);
    const grass = growFoliage(opts.spec, this.islands, trails, dips, solid, opts.isPhone);

    const solids = solid.build((shape) => litMaterial({ box: shape === 'cube', vertexColors: isForm(shape) }));
    this.bridgeDip = new BridgeDip(this.bridges, solids.cubes);
    const lit = emissive.build(() => emissiveMaterial(), true);
    this.lights.finalize(lit.cubes);
    // Mushroom caps: shaded like anything else, and faintly lit from within.
    const glows = glow.build((shape) => litMaterial({ box: shape === 'cube', vertexColors: isForm(shape), glow: shape === 'strand' ? 0.32 : shape === 'dome' ? 0.2 : 0.12, round: CAPS.has(shape) ? 0.35 : 0 }));
    const land = terrain.build();
    const crowns = leaves.build((shape) => litMaterial({ sway: 'leaves', vertexColors: isForm(shape), round: shape === 'puff' ? 0.6 : 0 }));
    this.scene.add(land, solids.group, lit.group, glows.group, crowns.group);
    // Everything in the scene so far stands still on its island, so its shadows are drawn once.
    bakeLighting(this.renderer, this.scene, land, crowns.group.children.filter((m) => m.name === 'spray' || m.name === 'puff'), opts.isPhone);
    const motes = this.lights.motes.filter((_, i) => !opts.isPhone || i % 5 < 3);
    this.scene.add(this.lights.group, this.waterfalls.group, grass, this.puffs.mesh, buildMotes(motes));
    this.addUpdater((_, dt) => this.puffs.update(dt));

    this.sky = new Sky(opts.isPhone);
    this.scene.add(this.backdrop(), this.bolt);
    this.fx = new PostFx(this.renderer, opts.isPhone);
    this.fx.enabled = new URLSearchParams(location.search).get('fx') !== 'off';

    // Ambient creatures: gulls circling each lighthouse lamp (about 5.9 above the island top),
    // a fish leaping in every puddle, and a cat on the Royce Hall steps. Loose pages leave the book.
    let fishSeed = 0;
    for (const spec of opts.spec.islands) {
      const [x, y, z] = spec.position;
      for (const prop of spec.props) {
        const px = x + prop.at[0], pz = z + prop.at[1];
        if (prop.type === 'lighthouse') {
          const gulls = new Gulls(new Vector3(px, y + 7.8, pz));
          this.scene.add(gulls.group);
          this.addUpdater((t) => gulls.update(t, this.reduced));
        } else if (prop.type === 'puddle') {
          const fish = new PuddleFish(new Vector3(px, y + 0.012, pz), Number(prop.r ?? 1), this.lights, fishSeed++);
          this.scene.add(fish.group);
          this.addUpdater((t) => fish.update(t, this.reduced));
        } else if (prop.type === 'tree') {
          const k = Number(prop.scale ?? 1);
          const petals = new Petals(BLOSSOM_CROWN.clone().multiplyScalar(k).add(new Vector3(px, y, pz)), 1.7 * k, opts.isPhone ? 60 : 130);
          this.scene.add(petals.mesh);
          this.addUpdater((t) => petals.update(t, this.reduced));
        } else if (prop.type === 'reading-desk') {
          const pages = new BookPages(new Vector3(px, y, pz));
          this.scene.add(pages.group);
          this.addUpdater((t) => pages.update(t, this.reduced));
        } else if (prop.type === 'brick-building') {
          const [cx, cy, cz] = ROYCE_CAT_SEAT;
          const cat = new StepCat(new Vector3(px + cx, y + cy, pz + cz), Math.PI / 4);
          this.scene.add(cat.group);
          this.addUpdater((t, dt) => cat.update(t, dt, this.reduced));
        }
      }
    }

    // Floating: every island drifts up and down on its own slow cycle, out of step with the others.
    opts.spec.islands.slice(0, MAX_ISLANDS).forEach((_, i) => {
      this.floats.push({ amp: 0.2 + 0.04 * ((i * 0.61) % 1), period: 6.5 + ((i * 1.7) % 2.6), phase: i * 2.1 });
    });

    this.rain = new Rain(opts.isPhone);
    this.scene.add(...this.rain.meshes);
    this.rain.placeSplashes(opts.spec.islands);

    const all = [...this.islands.values()].flatMap(corners);
    const b = screenPlaneBounds(all);
    this.iso.bounds = b;
    this.setReducedMotion(this.reduced);
    this.resize();
    this.fitAll(0);
  }

  // ---------- Camera ----------

  private freeRectSize(r: ScreenRect) {
    return { w: Math.max(80, r.right - r.left), h: Math.max(80, r.bottom - r.top) };
  }

  /** Default view: the whole archipelago fits between the header and the nav. */
  fitAll(dur = 400) {
    this.stopFollowing();
    const r = this.opts.freeRect(false);
    const { w, h } = this.freeRectSize(r);
    const b = this.iso.bounds;
    // The rock's undersides fade into haze, and the corners of the hit boxes are empty, so the view can come in past both.
    const scale = Math.min((w * 1.06) / (b.x1 - b.x0), (h * 1.14) / (b.y1 - b.y0));
    this.fitScale = scale;
    this.iso.minScale = scale * 0.7;
    this.iso.maxScale = scale * 3.2;
    const view = this.iso.viewFor((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (r.left + r.right) / 2, (r.top + r.bottom) / 2, scale);
    this.iso.animateTo(view, dur);
    this.focusOn((r.top + r.bottom) / 2, dur === 0);
    this.dirty = true;
  }

  /** The opening move: from a little closer in, back to where the view stands now. */
  arrive(dur: number) {
    const to: [number, number, number] = [this.iso.cx, this.iso.cy, this.iso.scale];
    this.iso.animateTo([to[0], to[1] + 1.2, to[2] * 1.16], 0);
    this.iso.animateTo(to, dur);
    this.dirty = true;
  }

  /** Keep the tilt-shift band on a screen height (CSS px from the top). */
  private focusOn(y: number, snap = false) {
    this.fx.setFocus(y / Math.max(1, window.innerHeight), snap);
  }

  /** Eases the camera so the island sits centered in the space the note leaves free. */
  focusIsland(id: string, withNote: boolean, dur = 400) {
    const island = this.islands.get(id);
    if (!island) return;
    this.stopFollowing();
    const r = this.opts.freeRect(withNote);
    const { w, h } = this.freeRectSize(r);
    const b = screenPlaneBounds(corners(island));
    const bw = b.x1 - b.x0;
    const bh = b.y1 - b.y0;
    // Come in close: the island fills the space it has, rim to rim.
    let scale = Math.min((w * 1.02) / bw, (h * 1.02) / bh, this.iso.maxScale);
    scale = Math.max(scale, this.iso.minScale);
    const view = this.iso.viewFor((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (r.left + r.right) / 2, (r.top + r.bottom) / 2, scale);
    this.iso.animateTo(view, dur);
    this.focusOn((r.top + r.bottom) / 2, dur === 0);
    this.dirty = true;
  }

  pan(dx: number, dy: number) {
    this.stopFollowing();
    this.iso.panBy(dx, dy);
    this.dirty = true;
  }

  zoom(px: number, py: number, factor: number) {
    this.iso.zoomAt(px, py, factor);
    this.dirty = true;
  }

  /**
   * Follow a moving point (the character) with gentle easing. A drag-to-pan or an island focus
   * stops following; the character's next move calls this again and the camera eases back.
   */
  follow(p: Vector3, vel?: { x: number; z: number }) {
    // Lead by about half a second of travel, capped so a sprint doesn't throw the view too far.
    if (vel) this.leadGoal.set(vel.x, 0, vel.z).multiplyScalar(0.45).clampLength(0, 3);
    else this.leadGoal.set(0, 0, 0);
    if (!this.followTarget) {
      this.followTarget = new Vector3();
      this.lead.set(0, 0, 0);
      // The first time the character moves, zoom in a little from the overview so it reads clearly.
      if (!this.hasFollowed) {
        this.hasFollowed = true;
        const scale = Math.min(this.iso.maxScale, Math.max(this.iso.scale, this.fitScale * 1.9));
        this.iso.animateTo([this.iso.cx, this.iso.cy, scale], 600);
      }
    }
    this.followTarget.copy(p);
  }

  /** In a stream, or in one of the lawns' rain puddles (they dry up on a clear evening). */
  inDip(x: number, z: number): boolean {
    const stream = shared.uStreams.value.some((s, i) => shared.uStreamInfo.value[i].x > 0 && toLines([[[s.x, s.y], [s.z, s.w]]], x, z) < shared.uStreamInfo.value[i].x);
    return stream || (shared.uWet.value > 0.9 && this.dips.some(([dx, dz, r]) => Math.hypot(x - dx, z - dz) < r));
  }

  onTrail(x: number, z: number): boolean {
    return toLines(this.worn, x, z) < TRAIL_HALF;
  }

  stopFollowing() {
    this.camVel.x = this.camVel.y = 0;
    this.followTarget = null;
    this.leadGoal.set(0, 0, 0);
  }

  get following(): boolean {
    return this.followTarget !== null;
  }

  private updateFollow(dt: number) {
    const target = this.followTarget;
    if (!target) return;
    // The look-ahead eases on its own, slower than the camera, so it never jerks when you turn.
    this.lead.lerp(this.leadGoal, this.reduced ? 1 : 1 - Math.exp(-dt * 2.5));
    if (!this.reduced) this.leadGoal.multiplyScalar(Math.exp(-dt * 3)); // fades once you stop
    const p = target.clone().add(this.reduced ? this.leadGoal.set(0, 0, 0) : this.lead);
    const r = this.opts.freeRect(false);
    const [tx, ty] = this.iso.viewFor(p.dot(ISO_RIGHT), p.dot(ISO_UP), (r.left + r.right) / 2, (r.top + r.bottom) / 2, this.iso.scale);
    // A critically damped spring: gathers speed as well as losing it, so the view never lurches
    // when the character sets off. Reduced motion snaps.
    if (this.reduced) {
      this.iso.cx = tx;
      this.iso.cy = ty;
    } else {
      const ease = (at: number, to: number, axis: 'x' | 'y') => {
        const w = 9, k = w * dt, damp = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k);
        const off = at - to, push = (this.camVel[axis] + w * off) * dt;
        this.camVel[axis] = (this.camVel[axis] - w * push) * damp;
        return to + (off + push) * damp;
      };
      this.iso.cx = ease(this.iso.cx, tx, 'x');
      this.iso.cy = ease(this.iso.cy, ty, 'y');
    }
    this.iso.clamp();
    this.iso.apply();
    this.focusOn(this.iso.toScreen(target).y);
  }

  /** Runs every frame before drawing. Return true if anything changed (forces a redraw under reduced motion). */
  addUpdater(fn: (t: number, dt: number) => boolean) {
    this.updaters.push(fn);
  }

  /** Ground point under a screen position: the island top the ray hits first, and where. */
  groundAt(px: number, py: number): { island: string; point: Vector3 } | null {
    const ray = this.iso.rayAt(px, py);
    let best: { island: string; point: Vector3 } | null = null;
    let bestD = Infinity;
    for (const [id, island] of this.islands) {
      // Where the ray crosses this island's top plane, if that's inside its footprint.
      const t = (island.top.y + islandBobAt(island.top.x, island.top.z) - ray.origin.y) / ray.direction.y;
      if (t <= 0) continue;
      const hit = ray.origin.clone().addScaledVector(ray.direction, t);
      const half = island.size / 2;
      if (Math.abs(hit.x - island.top.x) > half || Math.abs(hit.z - island.top.z) > half) continue;
      if (t < bestD) {
        bestD = t;
        best = { island: id, point: hit };
      }
    }
    return best;
  }

  /** Screen position of a world point, riding the island float like everything drawn there. */
  project(p: Vector3) {
    return this.iso.toScreen(new Vector3(p.x, p.y + islandBobAt(p.x, p.z), p.z));
  }

  private updateFloat(t: number) {
    this.floats.forEach((f, i) => {
      shared.uIslands.value[i].w = this.reduced ? 0 : f.amp * Math.sin((t / f.period) * Math.PI * 2 + f.phase);
    });
  }

  /** Screen rectangle an island covers (used to keep the note and bolts off it). */
  islandRect(id: string): ScreenRect | null {
    const island = this.islands.get(id);
    if (!island) return null;
    const pts = corners(island).map((p) => this.iso.toScreen(p));
    return {
      left: Math.min(...pts.map((p) => p.x)),
      right: Math.max(...pts.map((p) => p.x)),
      top: Math.min(...pts.map((p) => p.y)),
      bottom: Math.max(...pts.map((p) => p.y)),
    };
  }

  pick(px: number, py: number): string | null {
    const ray = this.iso.rayAt(px, py);
    let best: string | null = null;
    let bestD = Infinity;
    const hit = new Vector3();
    for (const [id, island] of this.islands) {
      if (ray.intersectBox(island.bounds, hit)) {
        const d = hit.distanceTo(ray.origin);
        if (d < bestD) {
          bestD = d;
          best = id;
        }
      }
    }
    return best;
  }

  // ---------- State ----------

  setHover(id: string | null) {
    this.lights.hover = id;
  }

  setActive(id: string | null) {
    this.lights.active = id;
  }

  setWeather(mode: WeatherMode) {
    setMood(mode === 'clear');
    this.sky.setClear(mode === 'clear', this.reduced);
    this.dirty = true;
    const rain: RainMode = mode === 'clear' ? 'none' : mode;
    this.rain.setMode(rain);
    shared.uShafts.value = mode === 'storm' ? 1 : mode === 'drizzle' ? 0.8 : 0.5;
    shared.uRain.value = mode === 'storm' ? 1 : mode === 'drizzle' ? 0.45 : 0;
    shared.uWet.value = mode === 'clear' ? 0.75 : 1;
  }

  setReducedMotion(on: boolean) {
    this.reduced = on;
    this.iso.reducedMotion = on;
    this.lights.reducedMotion = on;
    this.rain.setReducedMotion(on);
    this.dirty = true;
  }

  setFlash(v: number) {
    shared.uFlash.value = v * 1.5;
    this.bolt.visible = v > 0.02;
    this.dirty = true;
  }

  /** Lays out a lightning bolt along screen points (CSS px). It falls behind the islands. */
  setBolt(points: [number, number][]) {
    const w = window.innerWidth, h = window.innerHeight;
    const pos: number[] = [];
    const across: number[] = [];
    /** Breaks each stretch into smaller, uneven ones, so no piece of the bolt is ruler-straight. */
    const jag = (pts: [number, number][], times: number): [number, number][] => {
      if (!times) return pts;
      const out: [number, number][] = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
        const k = 0.35 + Math.random() * 0.3, off = (Math.random() - 0.5) * 0.34;
        out.push([x0 + (x1 - x0) * k - (y1 - y0) * off, y0 + (y1 - y0) * k + (x1 - x0) * off], [x1, y1]);
      }
      return jag(out, times - 1);
    };
    const ribbon = (coarse: [number, number][], width: number) => {
      const pts = jag(coarse, 2);
      const wide = (i: number) => width * (0.12 + 0.88 * (1 - i / (pts.length - 1)) ** 1.2);
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
        const len = Math.hypot(x1 - x0, y1 - y0) || 1;
        const nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
        const a = wide(i), b = wide(i + 1); // tapers to a thread
        const corner = (x: number, y: number, s: number, k: number) => {
          pos.push(((x + nx * s * k) / w) * 2 - 1, 1 - ((y + ny * s * k) / h) * 2, 0);
          across.push(s);
        };
        for (const [x, y, s, k] of [[x0, y0, -1, a], [x0, y0, 1, a], [x1, y1, 1, b], [x0, y0, -1, a], [x1, y1, 1, b], [x1, y1, -1, b]]) corner(x, y, s, k);
      }
    };
    if (points.length) ribbon(points, 8);
    // One thinner fork from partway down.
    const at = Math.floor(points.length * 0.45);
    if (points.length > 3) {
      const [fx, fy] = points[at];
      const dir = Math.sign(fx - points[at - 1][0]) || 1;
      ribbon([[fx, fy], [fx + dir * 34, fy + 30], [fx + dir * 42, fy + 62], [fx + dir * 78, fy + 96]], 3.5);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('aAcross', new BufferAttribute(new Float32Array(across), 1));
    this.bolt.geometry.dispose();
    this.bolt.geometry = g;
    if (points.length) shared.uFlashX.value = points[points.length - 1][0] / w;
  }

  /** The sky, stretched over the whole view behind everything else. */
  private backdrop() {
    const mesh = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform sampler2D uSkyTex; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(uSkyTex, vUv).rgb, 1.0); }',
        uniforms: { uSkyTex: shared.uSkyTex },
        blending: NoBlending,
        depthTest: false,
        depthWrite: false,
      }),
    );
    mesh.frustumCulled = false;
    mesh.renderOrder = -100;
    mesh.name = 'sky';
    return mesh;
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.fx.setSize(w, h);
    this.sky.setSize(w, h);
    this.iso.setSize(w, h);
    this.rain.resize(w, h);
    this.dirty = true;
  }

  /** Re-fit after a resize, keeping the current island framed if there is one. */
  refit(activeId: string | null, withNote: boolean) {
    // While following the character, keep the zoom and stay on them (a phone rotating mid-walk).
    const follow = this.followTarget?.clone();
    const scale = this.iso.scale;
    this.fitAll(0);
    if (follow) {
      this.iso.scale = Math.min(this.iso.maxScale, Math.max(this.iso.minScale, scale));
      this.followTarget = follow;
      const reduced = this.reduced;
      this.reduced = true; // snap rather than ease
      this.updateFollow(0);
      this.reduced = reduced;
      return;
    }
    if (activeId) this.focusIsland(activeId, withNote, 0);
  }

  // ---------- Loop ----------

  run() {
    const frame = (now: number) => {
      requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      const t = (now - this.start) / 1000;
      let changed = false;
      this.updateFloat(t);
      for (const fn of this.updaters) changed = fn(t, dt) || changed;
      changed = this.bridgeDip.update(dt) || changed;
      changed = this.fx.update(dt, this.reduced) || changed;
      changed = this.sky.update(dt, this.reduced) || changed;
      const moving = this.iso.update(now);
      if (!moving) this.updateFollow(dt);
      // Under reduced motion nothing animates, so only draw when something changed.
      if (this.reduced && !moving && !this.dirty && !changed) return;
      this.lights.update(t);
      this.onFrame?.();
      if (!this.reduced) shared.uTime.value = t;
      shared.uPx.value = 1 / (this.iso.scale * this.renderer.getPixelRatio());
      this.sky.render(this.renderer, this.iso.cx / 60, this.iso.cy / 60);
      this.fx.view(this.iso.cx, this.iso.cy, this.iso.width / this.iso.scale, this.iso.height / this.iso.scale);
      this.fx.render(this.scene, this.iso.camera, this.reduced);
      this.dirty = false;
      this.watchPerformance(now, dt);
    };
    requestAnimationFrame(frame);
  }

  /**
   * Gives up detail when frames get slow (60 fps target on desktop, 30 on phones), one step per
   * check: thinner rain, then mirror reflections, then resolution, then bloom and tilt-shift.
   */
  private watchPerformance(now: number, dt: number) {
    if (this.reduced || (import.meta.env.DEV && (window as { __fullQuality?: boolean }).__fullQuality)) return;
    this.frameTimes.push(dt * 1000);
    if (now < this.perfCheckAt) return;
    this.perfCheckAt = now + 2000;
    const sorted = this.frameTimes.sort((a, b) => a - b);
    this.frameTimes = [];
    const median = sorted[Math.floor(sorted.length / 2)] ?? 16;
    if (median <= (this.opts.isPhone ? 34 : 18.5)) {
      this.slowChecks = 0;
      return;
    }
    const density = this.rain.getDensity();
    if (density > 0.45) return this.rain.setDensity(density * 0.65);
    // Past this point each step is visible, so wait for two slow checks in a row.
    if (++this.slowChecks < 2) return;
    this.slowChecks = 0;
    const dpr = this.renderer.getPixelRatio();
    if (this.fx.reflections) this.fx.reflections = false;
    else if (dpr > 1) {
      this.renderer.setPixelRatio(Math.max(1, dpr * 0.75));
      this.resize();
    } else if (this.fx.enabled) this.fx.enabled = false;
    else {
      this.onStillSlow?.();
      this.onStillSlow = null;
    }
  }
}

export function createWorld(opts: WorldOptions): World {
  return new World(opts);
}

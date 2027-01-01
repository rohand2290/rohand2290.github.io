import { AdditiveBlending, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, type Vector3 } from 'three';
import { BOB_GLSL, lin, world } from './lighting';

export interface Mote {
  at: Vector3;
  size: number;
  color: string;
  /** How far it wanders from `at`; 0 for a bead of light that stays put. */
  drift: number;
}

const VERT = /* glsl */ `
${BOB_GLSL}
attribute vec4 aAt; // xyz, size
attribute vec4 aTint; // color, drift
uniform float uTime;
varying vec2 vQ;
varying vec3 vTint;
void main() {
  float r = fract(sin(dot(aAt.xyz, vec3(12.9898, 4.1414, 78.233))) * 43758.5453);
  float t = uTime * (0.25 + 0.2 * r) + r * 40.0;
  vec3 c = aAt.xyz + aTint.w * vec3(sin(t) + 0.4 * sin(t * 2.3 + r * 9.0), 0.8 * sin(t * 1.3 + r * 20.0), cos(t * 0.9 + r * 5.0));
  c.y += islandBob(aAt.xz);
  // Each brightens and dims on its own slow beat.
  float beat = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(uTime * (0.6 + r) + r * 50.0), 2.0);
  vQ = position.xy * 2.0;
  vTint = aTint.rgb * beat;
  vec4 v = viewMatrix * vec4(c, 1.0);
  v.xy += position.xy * aAt.w * (0.85 + 0.15 * beat);
  gl_Position = projectionMatrix * v;
}`;

const FRAG = /* glsl */ `
varying vec2 vQ;
varying vec3 vTint;
void main() {
  // A small round heart in a soft halo.
  float d = length(vQ);
  float a = smoothstep(0.3, 0.2, d) + 0.32 * pow(max(1.0 - d, 0.0), 2.0);
  gl_FragColor = vec4(vTint * a, 1.0);
}`;

/** Spores, sparks and fireflies: round points of light that wander a little where they hang. */
export function buildMotes(motes: Mote[]): Mesh {
  const base = new PlaneGeometry(1, 1);
  const g = new InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute('position', base.getAttribute('position'));
  const at = new Float32Array(motes.length * 4), tint = new Float32Array(motes.length * 4);
  motes.forEach((m, i) => {
    const c = lin(m.color, 1.15);
    at.set([m.at.x, m.at.y, m.at.z, m.size * 4.6], i * 4);
    tint.set([c.r, c.g, c.b, m.drift], i * 4);
  });
  g.setAttribute('aAt', new InstancedBufferAttribute(at, 4));
  g.setAttribute('aTint', new InstancedBufferAttribute(tint, 4));
  g.instanceCount = motes.length;
  const mesh = new Mesh(g, new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...world }, transparent: true, depthWrite: false, blending: AdditiveBlending }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

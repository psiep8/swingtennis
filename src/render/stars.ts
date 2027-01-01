// Night star field (AMB-1): a real sky full of stars above every venue when the selected sky is night
// (even with clouds: the night cloud dome is thin, so stars shine through). Deterministic star positions,
// no textures, no per-frame allocations. The dome follows the camera like the clouds and sits behind them.
import * as THREE from 'three';
import type { Stage } from './scene.ts';

export type StarField = {
  mesh: THREE.Points;
  /** Follow the camera, animate a soft twinkle and show/hide the stars. */
  update(camera: THREE.Camera, time: number, visible: boolean): void;
  readonly visible: boolean;
};

const STAR_COUNT = 1500;
const STAR_RADIUS = 600;

function mix32(x: number): number {
  let h = x >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}
const rnd = (n: number): number => mix32(0x51a7 + Math.imul(n + 1, 0x9e3779b1)) / 4294967296;

export type StarGeometryData = {
  positions: Float32Array;
  sizes: Float32Array;
  phases: Float32Array;
  colors: Float32Array;
  count: number;
};

/** Deterministic upper-hemisphere stars (every vertex above the horizon, y > 0). */
export function starFieldData(count = STAR_COUNT, radius = STAR_RADIUS): StarGeometryData {
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    // Uniform on the upper hemisphere, with a few more stars near the horizon where the TV cameras look.
    const y = 0.025 + 0.975 * Math.pow(rnd(i * 7 + 1), 1.2);
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = rnd(i * 7 + 2) * Math.PI * 2;
    positions[i * 3] = Math.cos(a) * r * radius;
    positions[i * 3 + 1] = y * radius;
    positions[i * 3 + 2] = Math.sin(a) * r * radius;
    const bright = Math.pow(rnd(i * 7 + 3), 5); // few big bright stars, many faint ones
    sizes[i] = 1.8 + bright * 3.8 + rnd(i * 7 + 4) * 0.9;
    phases[i] = rnd(i * 7 + 5) * Math.PI * 2;
    // Mostly cool white, some warm and some blue-white like real stars.
    const tint = rnd(i * 7 + 6);
    const warm = tint < 0.16 ? 1 : 0;
    const blue = tint > 0.84 ? 1 : 0;
    colors[i * 3] = 0.86 + warm * 0.14 - blue * 0.12;
    colors[i * 3 + 1] = 0.9 + warm * 0.04 - blue * 0.04;
    colors[i * 3 + 2] = 0.96 - warm * 0.22 + blue * 0.04;
  }
  return { positions, sizes, phases, colors, count };
}

const VERTEX = `
attribute float aSize;
attribute float aPhase;
attribute vec3 aColor;
uniform float uPixelRatio;
uniform float uTime;
varying vec3 vColor;
varying float vTw;
void main() {
  vTw = 0.82 + 0.18 * sin(uTime * 1.15 + aPhase);
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uPixelRatio;
}
`;

const FRAGMENT = `
varying vec3 vColor;
varying float vTw;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.06, d);
  a *= a;
  gl_FragColor = vec4(vColor * (1.15 + 0.45 * vTw), a * (0.72 + 0.28 * vTw));
}
`;

export function createStarField(stage: Stage): StarField {
  const data = starFieldData();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(data.sizes, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(data.phases, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(data.colors, 3));
  const uniforms = {
    uPixelRatio: { value: 1 },
    uTime: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: false,
  });
  const mesh = new THREE.Points(geo, material);
  mesh.name = 'night-stars';
  mesh.frustumCulled = false;
  mesh.renderOrder = -20; // behind the cloud dome (-10), in front of the sky photo
  mesh.visible = false;
  mesh.matrixAutoUpdate = true;
  stage.scene.add(mesh);
  const state = { mesh, visible: false };
  return {
    mesh,
    get visible() { return state.visible; },
    update(camera, time, visible) {
      if (mesh.visible !== visible) {
        state.visible = visible;
        mesh.visible = visible;
      }
      if (!visible) return;
      mesh.position.copy(camera.position);
      uniforms.uTime.value = time;
      uniforms.uPixelRatio.value = stage.renderer.getPixelRatio();
    },
  };
}

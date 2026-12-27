// Felt fibres that leave the ball when the racket strings hit it (shown in the slow-motion replays, 27/12).
// A small pool of soft tufts (THREE.Points with a fuzz sprite): they fly mostly along the ball's new direction,
// spread sideways, slow down in the air (felt is light) and fade out. The caller steps them with the replay dt
// (frameDt * REPLAY_SPEED) so they drift slowly in slow motion. No simulation data is touched here.
import * as THREE from 'three';

export type FeltFx = {
  /** Burst of fibres at the contact point; (vx, vy, vz) = ball velocity just after the hit, power 0..1. */
  burst(x: number, y: number, z: number, vx: number, vy: number, vz: number, power?: number): void;
  /** Advance the fibres; heightPx is the drawing-buffer height (for the point size in pixels). */
  update(dt: number, heightPx: number): void;
  /** Pool size and active count (diagnostics and tests). */
  readonly active: number;
};

// 27/12 notte: softer, finer fluff (the old version looked like popcorn blobs in the replays): more, smaller wisps.
const MAX_F = 150; // pool: about 3 bursts alive together
const BURST_N = 52; // fibres per hit
const LIFE_MIN = 0.5; // seconds (real time; in the replay they run at 35 % speed)
const LIFE_MAX = 1.0;
const GRAVITY = 2.2; // effective fall of a light fibre (m/s^2)
const DRAG = 3.2; // air drag (1/s)
const SIZE_MIN = 0.011; // sprite size at birth (m): with the close replay camera a wisp is 12-28 px
const SIZE_MAX = 0.026;

/** Soft tuft of felt: thin curved hairs (no blobs), white with alpha (colour comes per fibre). */
function tuftTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  let s = 7331;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  // Very faint fluff at the root: just enough to tie the hairs together.
  for (let i = 0; i < 5; i++) {
    const a = r() * Math.PI * 2;
    const d = r() * 6;
    const x = 32 + Math.cos(a) * d;
    const y = 32 + Math.sin(a) * d;
    const rad = 3 + r() * 4;
    const blob = g.createRadialGradient(x, y, 0, x, y, rad);
    blob.addColorStop(0, `rgba(255,255,255,${(0.1 + r() * 0.1).toFixed(2)})`);
    blob.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = blob;
    g.fillRect(0, 0, 64, 64);
  }
  // Thin curved hairs of different lengths, poking out of the fluff.
  for (let i = 0; i < 16; i++) {
    const a = r() * Math.PI * 2;
    const len = 12 + r() * 14;
    const x0 = 32 + Math.cos(a + 0.6) * (3 + r() * 5);
    const y0 = 32 + Math.sin(a + 0.6) * (3 + r() * 5);
    const bend = (r() - 0.5) * 1.3;
    g.strokeStyle = `rgba(255,255,255,${(0.28 + r() * 0.4).toFixed(2)})`;
    g.lineWidth = 0.7 + r() * 0.8;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(32 + Math.cos(a + bend) * len * 0.55, 32 + Math.sin(a + bend) * len * 0.55, 32 + Math.cos(a) * len, 32 + Math.sin(a) * len);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createFeltFx(scene: THREE.Scene): FeltFx {
  const pos = new Float32Array(MAX_F * 3);
  const col = new Float32Array(MAX_F * 3);
  const alp = new Float32Array(MAX_F);
  const siz = new Float32Array(MAX_F);
  const vel = new Float32Array(MAX_F * 3);
  const age = new Float32Array(MAX_F);
  const life = new Float32Array(MAX_F);
  const a0 = new Float32Array(MAX_F);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alp, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(siz, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: tuftTexture() }, uHeight: { value: 720 } },
    vertexShader: `
      attribute vec3 aColor; attribute float aAlpha; attribute float aSize;
      uniform float uHeight; varying vec3 vColor; varying float vAlpha;
      void main() {
        vColor = aColor; vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * projectionMatrix[1][1] * uHeight * 0.5 / max(0.05, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uMap; varying vec3 vColor; varying float vAlpha;
      void main() {
        vec4 t = texture2D(uMap, gl_PointCoord);
        float a = t.a * vAlpha;
        if (a < 0.012) discard;
        gl_FragColor = vec4(vColor, a);
      }`,
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 3;
  scene.add(points);
  let seed = 20261227;
  const rnd = (): number => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  let cursor = 0;
  let alive = 0;

  const burst: FeltFx['burst'] = (x, y, z, vx, vy, vz, power = 1) => {
    const vmag = Math.hypot(vx, vy, vz) || 1;
    const dx = vx / vmag, dy = vy / vmag, dz = vz / vmag;
    const p = Math.min(1, Math.max(0.25, power));
    const n = Math.round(BURST_N * (0.55 + 0.45 * p));
    for (let k = 0; k < n; k++) {
      const i = cursor;
      cursor = (cursor + 1) % MAX_F;
      // Contact patch on the ball: anywhere on the side facing the racket (around the ball centre, radius 3.3 cm).
      const ox = (rnd() * 2 - 1) * 0.033, oy = (rnd() * 2 - 1) * 0.033, oz = (rnd() * 2 - 1) * 0.033;
      pos[i * 3] = x + ox;
      pos[i * 3 + 1] = Math.max(0.02, y + oy);
      pos[i * 3 + 2] = z + oz;
      // Velocity: a share of the outgoing ball speed along its direction, plus sideways spread and a small lift.
      const sp = (0.35 + rnd() * 1.25) * (0.55 + 0.75 * p) * Math.min(2.2, 0.5 + vmag * 0.09);
      const sx = (rnd() * 2 - 1) * 0.85, sy = (rnd() * 2 - 1) * 0.7, sz = (rnd() * 2 - 1) * 0.85;
      vel[i * 3] = dx * sp * 0.75 + (sx - dx * (sx * dx + sy * dy + sz * dz)) * sp * 0.55;
      vel[i * 3 + 1] = Math.max(0.05, dy * sp * 0.55 + sy * sp * 0.45 + 0.25 + rnd() * 0.5);
      vel[i * 3 + 2] = dz * sp * 0.75 + (sz - dz * (sx * dx + sy * dy + sz * dz)) * sp * 0.55;
      age[i] = 0;
      life[i] = LIFE_MIN + rnd() * (LIFE_MAX - LIFE_MIN);
      a0[i] = 0.55 + rnd() * 0.3;
      siz[i] = SIZE_MIN + rnd() * (SIZE_MAX - SIZE_MIN);
      // Felt colours: fluorescent yellow-green, paler white-ish hairs and a few darker olive fibres.
      const t = rnd();
      if (t < 0.6) { col[i * 3] = 0.86; col[i * 3 + 1] = 0.95; col[i * 3 + 2] = 0.22; }
      else if (t < 0.9) { col[i * 3] = 0.96; col[i * 3 + 1] = 0.98; col[i * 3 + 2] = 0.78; }
      else { col[i * 3] = 0.7; col[i * 3 + 1] = 0.8; col[i * 3 + 2] = 0.25; }
      alp[i] = a0[i];
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aColor.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
    geo.attributes.aAlpha.needsUpdate = true;
  };

  const update: FeltFx['update'] = (dt, heightPx) => {
    if (dt <= 0) return;
    mat.uniforms.uHeight!.value = heightPx;
    let count = 0;
    const drag = Math.exp(-DRAG * dt);
    for (let i = 0; i < MAX_F; i++) {
      if (life[i] <= 0) continue;
      age[i] += dt;
      if (age[i] >= life[i]) {
        life[i] = 0;
        alp[i] = 0;
        pos[i * 3 + 1] = -10; // park dead points below the court
        continue;
      }
      count++;
      const k = age[i] / life[i];
      vel[i * 3] *= drag;
      vel[i * 3 + 1] = vel[i * 3 + 1] * drag - GRAVITY * dt;
      vel[i * 3 + 2] *= drag;
      pos[i * 3] += vel[i * 3]! * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1]! * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2]! * dt;
      if (pos[i * 3 + 1]! < 0.012) { pos[i * 3 + 1] = 0.012; vel[i * 3 + 1] = 0; vel[i * 3] = vel[i * 3]! * 0.5; vel[i * 3 + 2] = vel[i * 3 + 2]! * 0.5; }
      const fade = k < 0.6 ? 1 : Math.max(0, 1 - (k - 0.6) / 0.4);
      alp[i] = a0[i]! * fade;
    }
    alive = count;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aAlpha.needsUpdate = true;
  };

  return { burst, update, get active() { return alive; } };
}

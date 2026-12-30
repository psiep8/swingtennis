// M2: clay dust raised by sliding feet (foot slip, called from effects.ts slideDust).
// The bounce grains (grainTexture in effects.ts) are fine grit: at TV distance their specks land on sub-pixel dots
// and the slip dust could not be seen at all (28/12 review at 0.25x). Here each slip puff is a soft, broken powder
// cloud (a few lobes plus fine grit, not a clean cotton ball): it is born at the foot, grows to about half a metre,
// drifts opposite the slide and fades out. Instanced billboard quads, one draw call, only on clay.
import * as THREE from 'three';

export const FOOT_DUST = {
  max: 120, // puffs in the pool (alive at once at full slip: ~95 with both feet)
  rate: 1.2, // puffs per game frame (1/60 s) at strength 1, for one slipping foot
  s0: [0.16, 0.24] as const, // m: quad size at birth
  s1: [0.44, 0.62] as const, // m: quad size at the end of its life
  life: [0.45, 0.85] as const, // s
  rise: [0.22, 0.55] as const, // m/s: upward speed at birth
  drift: [0.35, 1.0] as const, // m/s: speed opposite the slide direction
  gravity: -0.25, // m/s^2: the powder hangs, then slowly settles
  drag: 2.1, // 1/s: the cloud slows down quickly
  fadeIn: 0.06, // s
  fadeOut: 2.4, // the puff fades (shrinks) over its last 1/fadeOut of life
  floor: 0.06, // m: the powder hugs the ground
} as const;

/** One puff at birth: velocities (m/s), life (s), sizes (m), roll (rad) and spin (rad/s). Pure (rnd injectable). */
export type PuffSpec = { vx: number; vy: number; vz: number; life: number; s0: number; s1: number; rot: number; spin: number };

export function slidePuff(dir: number, rnd: () => number = Math.random): PuffSpec {
  const r = (a: number, b: number): number => a + rnd() * (b - a);
  return {
    vx: (rnd() * 2 - 1) * 0.45,
    vy: r(FOOT_DUST.rise[0], FOOT_DUST.rise[1]),
    vz: -dir * r(FOOT_DUST.drift[0], FOOT_DUST.drift[1]) + (rnd() * 2 - 1) * 0.3,
    life: r(FOOT_DUST.life[0], FOOT_DUST.life[1]),
    s0: r(FOOT_DUST.s0[0], FOOT_DUST.s0[1]),
    s1: r(FOOT_DUST.s1[0], FOOT_DUST.s1[1]),
    rot: rnd() * Math.PI * 2,
    spin: (rnd() * 2 - 1) * 0.8,
  };
}

/** Pale clay powder: overlapping soft lobes with a ragged rim, and fine specks so it reads as dust, not a ball. */
function puffTexture(): THREE.CanvasTexture {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d')!;
  let s = 7331;
  const r = (): number => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const lobe = (x: number, y: number, rad: number, al: number): void => {
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(255,255,255,${al.toFixed(3)})`);
    gr.addColorStop(0.5, `rgba(255,255,255,${(al * 0.55).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  };
  lobe(S / 2, S / 2, 44, 0.2);
  for (let i = 0; i < 9; i++) {
    const a = r() * Math.PI * 2;
    const d = 8 + r() * 22;
    lobe(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d * 0.8, 16 + r() * 18, 0.1 + r() * 0.12);
  }
  for (let i = 0; i < 40; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 46;
    g.fillStyle = `rgba(255,255,255,${(0.25 + r() * 0.35).toFixed(2)})`;
    g.beginPath();
    g.arc(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, 0.6 + r() * 1.4, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export type FootDust = {
  /** k = game frames elapsed (dt * 60) times the slip strength (0..1): the emission rate follows it. */
  emit(x: number, z: number, dir: number, k: number): void;
  /** V5: small wind-blown puff (rare red dust on clay), stretched and carried along the wind vector (wx, wz) m/s. */
  gust(x: number, z: number, wx: number, wz: number, k: number): void;
  update(dt: number, camera: THREE.Camera, wind?: { x: number; z: number }): void;
};

type Puff = {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  age: number; life: number; s0: number; s1: number; rot: number; spin: number; alive: boolean;
};

export function createFootDust(scene: THREE.Scene): FootDust {
  const N = FOOT_DUST.max;
  const pool: Puff[] = [];
  for (let i = 0; i < N; i++) pool.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, s0: 0.1, s1: 0.1, rot: 0, spin: 0, alive: false });
  const geo = new THREE.PlaneGeometry(1, 1);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: puffTexture(), transparent: true, depthWrite: false }), N);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.name = 'fx-foot-dust';
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < N; i++) {
    mesh.setMatrixAt(i, ZERO);
    mesh.setColorAt(i, white);
  }
  mesh.instanceMatrix.needsUpdate = true;
  scene.add(mesh);

  let next = 0;
  let acc = 0;
  let colorDirty = false;
  const M = new THREE.Matrix4();
  const S = new THREE.Vector3();
  const V = new THREE.Vector3();
  const C = new THREE.Color();
  const Q = new THREE.Quaternion();
  const QR = new THREE.Quaternion();
  const Z_AXIS = new THREE.Vector3(0, 0, 1);
  const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

  const spawn = (x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, rot: number, spin: number, cr: number, cg: number, cb: number): void => {
    const p = pool[next]!;
    Object.assign(p, { x, y, z, vx, vy, vz, age: 0, life, s0, s1, rot, spin, alive: true });
    mesh.setColorAt(next, C.setRGB(cr, cg, cb, THREE.SRGBColorSpace));
    colorDirty = true;
    next = (next + 1) % N;
  };

  const emit = (x: number, z: number, dir: number, k: number): void => {
    acc = Math.min(4, acc + Math.max(0, k) * FOOT_DUST.rate);
    while (acc >= 1) {
      acc -= 1;
      const sp = slidePuff(dir);
      // pale clay powder, a little lighter than the court (#a55c48) and slightly varied per puff
      spawn(x + rnd(-0.11, 0.11), rnd(0.07, 0.17), z + rnd(-0.11, 0.11), sp.vx, sp.vy, sp.vz, sp.life, sp.s0, sp.s1, sp.rot, sp.spin,
        rnd(0.93, 0.98), rnd(0.70, 0.78), rnd(0.54, 0.62));
    }
  };

  const gust = (x: number, z: number, wx: number, wz: number, k: number): void => {
    const n = Math.max(1, Math.round(3 * k));
    for (let i = 0; i < n; i++) {
      const j = rnd(-0.18, 0.18);
      // deeper red than foot powder: dry clay lifted by the wind, low and stretched along the wind
      spawn(x + rnd(-0.35, 0.35), rnd(0.10, 0.22), z + rnd(-0.35, 0.35), wx * rnd(0.35, 0.6) + j, rnd(0.1, 0.35), wz * rnd(0.35, 0.6) + j,
        rnd(0.9, 1.5), rnd(0.22, 0.32), rnd(0.6, 0.85), rnd(0, 6.28), rnd(-0.3, 0.3),
        rnd(0.86, 0.92), rnd(0.47, 0.54), rnd(0.33, 0.4));
    }
  };

  const update = (dt: number, camera: THREE.Camera, wind?: { x: number; z: number }): void => {
    const wx = wind?.x ?? 0;
    const wz = wind?.z ?? 0;
    let dirty = false;
    for (let i = 0; i < N; i++) {
      const p = pool[i]!;
      if (!p.alive) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.alive = false;
        mesh.setMatrixAt(i, ZERO);
        dirty = true;
        continue;
      }
      const damp = Math.max(0, 1 - FOOT_DUST.drag * dt);
      // V5: the light powder is carried by the wind (same wind vector as the players and the dust particles)
      p.vx += (wx - p.vx) * 0.55 * Math.min(1, dt * 2);
      p.vz += (wz - p.vz) * 0.55 * Math.min(1, dt * 2);
      p.vx *= damp;
      p.vz *= damp;
      p.vy = p.vy * damp + FOOT_DUST.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < FOOT_DUST.floor) {
        p.y = FOOT_DUST.floor;
        if (p.vy < 0) p.vy = 0;
      }
      const t = p.age / p.life; // 0 -> 1
      const size = p.s0 + (p.s1 - p.s0) * Math.min(1, t * 1.6);
      const fade = Math.min(1, p.age / FOOT_DUST.fadeIn) * Math.min(1, (1 - t) * FOOT_DUST.fadeOut);
      p.rot += p.spin * dt;
      S.setScalar(size * fade);
      V.set(p.x, p.y, p.z);
      Q.copy(camera.quaternion).multiply(QR.setFromAxisAngle(Z_AXIS, p.rot));
      M.compose(V, Q, S);
      mesh.setMatrixAt(i, M);
      dirty = true;
    }
    if (dirty) mesh.instanceMatrix.needsUpdate = true;
    if (colorDirty && mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
      colorDirty = false;
    }
  };

  return { emit, gust, update };
}

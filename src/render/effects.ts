// Ball trail, bounce debris and bounce marks, different for each surface:
// clay kicks up orange dust made of distinct grains (grainTexture: fine specks, mid grains and heavier grit that arcs
// and falls back) plus a low skirt on the ground; the mark lasts 7 s (26/12: the life and max arguments were swapped,
// so marks died after 0.7 s instead of 7 s). 26/12 refinement: the clay mark is an oval pressed scar along the ball
// direction (soft broken-edged blotch, claySmearTexture, with a darker centre and a small trailing skid), not a round
// dark hole; grass throws green blades and soil; hard/indoor only pale specks and keep the old soft round mark.
// F9: slides trail dust (slideDust each frame) and leave dragged skid streaks on the floor (slideMark).
import * as THREE from 'three';
import type { SurfaceName } from '../sim/ball.ts';
import { createFootDust } from './footDust.ts';
import { dustPuffRate } from '../sim/windProps.ts';

export type EffectsInput = {
  x: number;
  y: number;
  z: number;
  speed: number; // horizontal speed (m/s)
  dt: number;
  camera: THREE.Camera;
};
export type EffectsView = {
  update(a: EffectsInput, wind?: { x: number; z: number }): void; // V5: wind vector at the court (m/s), same wind field as players and props
  bounce(x: number, z: number, k: number, rot?: number): void; // ground bounce from the sim: dust and marks at the contact point (rot = ball travel direction on the floor, for the oval)
  setMarks(on: boolean): void;
  slideDust(x: number, z: number, dir: number, dt: number): void; // F9: dust cloud at the feet while sliding (dir = lateral slide direction)
  slideMark(x0: number, z0: number, x1: number, z1: number): void; // F9: skid mark along the slide segment
  setWear(w: number): void; // surface wear 0..1 (grass 0 = lush ... 1 = worn): how many grass blades a bounce kicks up
  clearMarks(): void; // re-dragged court (clay, new set): every bounce and skid mark on the floor disappears
  trailTone(hex: string, seconds: number): void; // G2: coloured trail ('#rrggbb') for a moment after a human hit
};

const TRAIL_N = 26;
const TRAIL_AGE = 0.24; // seconds a trail point lives
const MAX_P = 320;
const MAX_MARKS = 32;

type Particle = {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  life: number; max: number; s0: number; s1: number; g: number; drag: number;
  windK: number; // V5: how far the particle is carried toward the wind speed (0..1)
  r: number; gcol: number; b: number; alive: boolean;
};
type Mark = { x: number; z: number; life: number; max: number; w: number; len: number; rot: number; r: number; gcol: number; b: number; alive: boolean };

function radialTexture(inner: number, soft: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (soft) {
    gr.addColorStop(0, `rgba(255,255,255,${inner})`);
    gr.addColorStop(0.55, `rgba(255,255,255,${inner * 0.45})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
  } else {
    gr.addColorStop(0, `rgba(255,255,255,${inner})`);
    gr.addColorStop(0.72, `rgba(255,255,255,${inner * 0.85})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
  }
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Clay bounce mark: a soft blotch with broken, uneven edges (lobes added and a few bites taken out toward the rim),
 * so the scar reads as clay pressed down by the ball and blends into the surface instead of a clean round disc.
 * Drawn white with alpha only: the colour comes from the instance colour (pale halo, darker centre).
 */
function claySmearTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  let s = 9137;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const lobe = (x: number, y: number, rad: number, al: number) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(255,255,255,${al.toFixed(2)})`);
    gr.addColorStop(0.55, `rgba(255,255,255,${(al * 0.72).toFixed(2)})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  };
  lobe(64, 64, 44, 0.5);
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2;
    const d = 6 + r() * 28;
    lobe(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 6 + r() * 12, 0.1 + r() * 0.2);
  }
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 12; i++) {
    const a = r() * Math.PI * 2;
    const d = 32 + r() * 14;
    lobe(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 5 + r() * 9, 0.22 + r() * 0.3);
  }
  g.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Clay dust cluster: only a very faint powder haze to bind the grains, with a few dozen distinct grains of three
 * sizes (fine specks, mid grains, a few larger crumbs) grouped in small clumps. A particle quad then reads as
 * flying grit instead of a soft white ball or a uniform speckle (owner's request 26/12: "polvere a granelli più veri").
 */
function grainTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 58);
  gr.addColorStop(0, 'rgba(255,255,255,0.10)');
  gr.addColorStop(0.55, 'rgba(255,255,255,0.05)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  let s = 4217;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const grain = (x: number, y: number, rad: number, al: number) => {
    const halo = g.createRadialGradient(x, y, rad * 0.6, x, y, rad * 2.1);
    halo.addColorStop(0, `rgba(255,255,255,${(al * 0.28).toFixed(2)})`);
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(x, y, rad * 2.1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = `rgba(255,255,255,${al.toFixed(2)})`;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  };
  for (let cl = 0; cl < 16; cl++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 40;
    const cx = 64 + Math.cos(a) * d;
    const cy = 64 + Math.sin(a) * d;
    const n = 1 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const k = r();
      const x = cx + (r() * 2 - 1) * 11;
      const y = cy + (r() * 2 - 1) * 11;
      const dd = Math.hypot(x - 64, y - 64);
      if (dd > 52) continue;
      const rad = (k < 0.45 ? 1.1 + r() * 1.3 : k < 0.8 ? 2.3 + r() * 1.8 : 4.0 + r() *2.6) * (1 - dd / 130);
      grain(x, y, rad, (0.55 + r() * 0.4) * (1 - dd / 85));
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createEffects(scene: THREE.Scene, surface: SurfaceName): EffectsView {
  let marksOn = true; // persistent clay marks, on every quality tier (setMarks follows QUALITY[tier].clayMarks)
  let surfaceWear = 0; // 0 = fresh surface, 1 = fully worn (grass: sets how many blades a bounce kicks up)
  // ---- Trail ribbon ----
  const trailPos = new Float32Array(TRAIL_N * 2 * 3);
  const trailCol = new Float32Array(TRAIL_N * 2 * 4);
  const trailIdx: number[] = [];
  for (let i = 0; i < TRAIL_N - 1; i++) {
    const a = i * 2;
    trailIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 4));
  trailGeo.setIndex(trailIdx);
  trailGeo.setDrawRange(0, 0);
  const trail = new THREE.Mesh(
    trailGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  trail.frustumCulled = false;
  trail.renderOrder = 5;
  scene.add(trail);
  const pts: { x: number; y: number; z: number; age: number }[] = [];

  // ---- Particles (billboard quads) ----
  const particles: Particle[] = [];
  for (let i = 0; i < MAX_P; i++) particles.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, s0: 0.1, s1: 0.1, g: 0, drag: 0, windK: 0.35, r: 1, gcol: 1, b: 1, alive: false });
  const pGeo = new THREE.PlaneGeometry(1, 1);
  const pTex = surface === 'clay' ? grainTexture() : radialTexture(1, true); // clay dust is grit, not soft balls
  const pMesh = new THREE.InstancedMesh(pGeo, new THREE.MeshBasicMaterial({ map: pTex, transparent: true, depthWrite: false }), MAX_P);
  pMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  pMesh.frustumCulled = false;
  pMesh.renderOrder = 6;
  pMesh.name = 'fx-particles'; // the match bot reads the live instances by name
  const white = new THREE.Color(1, 1, 1);
  // Start with every instance collapsed to zero scale: unused instances must never draw at the origin
  // (a white disc on the floor under the net).
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MAX_P; i++) pMesh.setMatrixAt(i, ZERO);
  pMesh.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < MAX_P; i++) pMesh.setColorAt(i, white);
  scene.add(pMesh);
  // M2 (28/12): slip dust on clay is a soft powder cloud (footDust.ts) so it reads on TV; the bounce grains above
  // stay as they are.
  const footDust = surface === 'clay' ? createFootDust(scene) : null;
  let pNext = 0;
  let pColorDirty = false;
  let mColorDirty = false;
  const M = new THREE.Matrix4();
  const S = new THREE.Vector3();
  const V = new THREE.Vector3();
  const C = new THREE.Color();
  const dx = new THREE.Vector3();
  const dc = new THREE.Vector3();
  const side = new THREE.Vector3();

  // ---- Bounce marks (flat quads on the floor) ----
  const marks: Mark[] = [];
  for (let i = 0; i < MAX_MARKS; i++) marks.push({ x: 0, z: 0, life: 0, max: 1, w: 0.3, len: 0.3, rot: 0, r: 1, gcol: 1, b: 1, alive: false });
  const mTex = surface === 'clay' ? claySmearTexture() : radialTexture(0.95, true); // hard/indoor keep the round soft mark
  const mGeo = new THREE.PlaneGeometry(1, 1);
  mGeo.rotateX(-Math.PI / 2);
  const mMesh = new THREE.InstancedMesh(mGeo, new THREE.MeshBasicMaterial({ map: mTex, transparent: true, depthWrite: false }), MAX_MARKS);
  mMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mMesh.frustumCulled = false;
  mMesh.renderOrder = 2;
  mMesh.name = 'fx-marks'; // the match bot reads the live instances by name
  for (let i = 0; i < MAX_MARKS; i++) mMesh.setMatrixAt(i, ZERO);
  mMesh.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < MAX_MARKS; i++) mMesh.setColorAt(i, white);
  scene.add(mMesh);
  let mNext = 0;

  const emit = (p: Omit<Particle, 'alive' | 'life' | 'max' | 'windK'> & { life: number; windK?: number }) => {
    const t = particles[pNext];
    Object.assign(t, p);
    t.windK = p.windK ?? 0.35;
    t.max = p.life;
    t.alive = true;
    pMesh.setColorAt(pNext, C.setRGB(p.r, p.gcol, p.b, THREE.SRGBColorSpace));
    pColorDirty = true;
    pNext = (pNext + 1) % MAX_P;
  };
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);

  const spawnBounce = (x: number, z: number, k: number, rot = 0) => {
    // k: impact strength 0.35..1.5; rot: direction the ball is travelling on the floor (oval marks point that way)
    const j = () => rnd(-1, 1);
    if (surface === 'clay') {
      // Photo 05: a gritty spray of pale orange dust from the contact point, made of distinct grains (grainTexture:
      // sizes 4-14 cm) that rise and thin out; no big soft blobs, no cotton balls.
      const spray = Math.round(22 + 20 * k);
      for (let i = 0; i < spray; i++) {
        const a = rnd(0, Math.PI * 2);
        const rad = rnd(0, 0.09);
        const up = rnd(0.7, 2.4) * k;
        emit({
          x: x + Math.cos(a) * rad, y: 0.03 + rnd(0, 0.05), z: z + Math.sin(a) * rad,
          vx: Math.cos(a) * rnd(0.06, 0.36) + j() * 0.09, vy: up, vz: Math.sin(a) * rnd(0.06, 0.36) + j() * 0.09,
          life: rnd(0.35, 0.8), s0: rnd(0.036, 0.056), s1: rnd(0.08, 0.13), g: -0.7, drag: 1.6,
          r: rnd(0.96, 1.0), gcol: rnd(0.56, 0.66), b: rnd(0.36, 0.46),
        });
      }
      // 2) low skirt: dust that hugs the ground and spreads sideways.
      const skirt = Math.round(5 + 5 * k);
      for (let i = 0; i < skirt; i++) {
        const a = (i / skirt) * Math.PI * 2 + rnd(-0.4, 0.4);
        emit({
          x: x + Math.cos(a) * 0.06, y: 0.025, z: z + Math.sin(a) * 0.06,
          vx: Math.cos(a) * rnd(0.3, 0.7), vy: rnd(0.06, 0.25) * k, vz: Math.sin(a) * rnd(0.3, 0.7),
          life: rnd(0.4, 0.7), s0: rnd(0.042, 0.064), s1: rnd(0.095, 0.15), g: -0.3, drag: 2.2,
          r: rnd(0.92, 0.98), gcol: rnd(0.5, 0.58), b: rnd(0.3, 0.38),
        });
      }
      // 3) heavier grit that arcs up and falls back (darker clay crumbs, small on screen).
      const grains = Math.round(8 + 8 * k);
      for (let i = 0; i < grains; i++) {
        emit({
          x: x + j() * 0.04, y: 0.03, z: z + j() * 0.04,
          vx: j() * 0.9, vy: rnd(1.2, 3.0) * k, vz: j() * 0.9,
          life: rnd(0.3, 0.55), s0: rnd(0.014, 0.022), s1: 0.012, g: -5.5, drag: 0.5, windK: 0.08,
          r: rnd(0.74, 0.86), gcol: rnd(0.33, 0.42), b: rnd(0.2, 0.26),
        });
      }
      // 7 s on the court (docs/ASSETS.md): life = max = 7 s, fades out over its last 30%. Oval pressed scar along the
      // ball direction: a pale dust halo, a softer darker centre and a small trailing skid behind the contact point.
      if (marksOn) {
        const ux = Math.cos(rot);
        const uz = -Math.sin(rot); // local +x of the floor quad = ball direction
        const halo = 0.36 + 0.10 * k;
        const crater = 0.21 + 0.07 * k;
        mark(x, z, 7, 7, halo, 0.92, 0.55, 0.34, halo * 1.5, rot);
        mark(x, z, 7, 7, crater, 0.6, 0.255, 0.135, crater * 1.8, rot);
        mark(x - ux * 0.1, z - uz * 0.1, 7, 7, 0.055 + 0.015 * k, 0.62, 0.26, 0.14, 0.24 + 0.1 * k, rot);
      }
    } else if (surface === 'grass') {
      // Lush lawn: the bounce kicks up little tufts of blades (more with a harder bounce). The more the court is
      // worn, the fewer blades fly — on a bare, worn baseline almost none — and more soil specks come up instead.
      const lush = 1 - surfaceWear;
      const blades = Math.round((3 + 9 * k) * lush);
      for (let i = 0; i < blades; i++) {
        emit({
          x: x + j() * 0.04, y: 0.03, z: z + j() * 0.04,
          vx: j() * 1.6 * k, vy: rnd(1.4, 3.2) * k, vz: j() * 1.6 * k,
          life: rnd(0.5, 0.85), s0: rnd(0.05, 0.08), s1: 0.025, g: -7.5, drag: 0.4,
          r: rnd(0.45, 0.6), gcol: rnd(0.72, 0.86), b: rnd(0.24, 0.34),
        });
      }
      const specks = Math.round((1 + 2 * k) * (0.3 + 0.7 * surfaceWear));
      for (let i = 0; i < specks; i++) {
        emit({
          x: x + j() * 0.04, y: 0.04, z: z + j() * 0.04,
          vx: j() * 0.5, vy: rnd(0.4, 1.0) * k, vz: j() * 0.5,
          life: rnd(0.35, 0.55), s0: 0.06, s1: rnd(0.18, 0.28), g: -2.2, drag: 2.2,
          r: 0.4, gcol: 0.32, b: 0.2,
        });
      }
      mark(x, z, 6, 6, (0.26 + 0.1 * k) * (0.55 + 0.45 * lush), 0.24, 0.3, 0.17);
    } else {
      // Hard / indoor: small pale specks of surface dust.
      const n = surface === 'indoor' ? Math.round(2 + 2 * k) : Math.round(3 + 3 * k);
      for (let i = 0; i < n; i++) {
        emit({
          x: x + j() * 0.03, y: 0.03, z: z + j() * 0.03,
          vx: j() * 0.9 * k, vy: rnd(0.4, 1.3) * k, vz: j() * 0.9 * k,
          life: rnd(0.25, 0.45), s0: 0.035, s1: rnd(0.08, 0.13), g: -3, drag: 1.8,
          r: 0.93, gcol: 0.95, b: 0.98,
        });
      }
      if (surface === 'hard') mark(x, z, 1.6, 1.6, 0.2 + 0.08 * k, 0.85, 0.9, 0.95);
      else mark(x, z, 1.3, 1.3, 0.18 + 0.06 * k, 0.8, 0.86, 0.92);
    }
  };
  const mark = (x: number, z: number, life: number, max: number, size: number, r: number, g: number, b: number, len = size, rot = 0) => {
    const mk = marks[mNext];
    Object.assign(mk, { x, z, life, max, w: size, len, rot, r, gcol: g, b, alive: true });
    mMesh.setColorAt(mNext, C.setRGB(r, g, b, THREE.SRGBColorSpace));
    mColorDirty = true;
    mNext = (mNext + 1) % MAX_MARKS;
  };

  // F9: dust trail at the player's feet while sliding, different for each surface.
  const slideDust = (x: number, z: number, dir: number, dt: number): void => {
    const k = Math.min(1, dt * 60);
    const j = () => rnd(-1, 1);
    if (surface === 'clay') {
      // Pale powder cloud hugging the ground (footDust: soft puffs that grow to ~0.5 m and drift opposite the
      // slide), plus a few distinct grains of clay kicked out from the feet (grainTexture).
      footDust?.emit(x, z, dir, k);
      const crumbs = (k > 0.2 ? 1 : 0) + (k > 0.6 && Math.random() < 0.5 ? 1 : 0);
      for (let i = 0; i < crumbs; i++) {
        if (Math.random() > 0.75 * k) continue;
        emit({
          x: x + j() * 0.1, y: 0.04 + rnd(0, 0.06), z: z + j() * 0.1,
          vx: j() * 0.5, vy: rnd(0.3, 0.95), vz: -dir * rnd(0.4, 1.2) + j() * 0.35,
          life: rnd(0.45, 0.8), s0: rnd(0.05, 0.07), s1: rnd(0.11, 0.17), g: -0.6, drag: 2.0,
          r: rnd(0.95, 1.0), gcol: rnd(0.54, 0.64), b: rnd(0.34, 0.44),
        });
      }
    } else if (surface === 'grass') {
      if (Math.random() < 0.5 * k * (0.15 + 0.85 * (1 - surfaceWear))) {
        emit({
          x: x + j() * 0.08, y: 0.04, z: z + j() * 0.08,
          vx: j() * 1.2, vy: rnd(0.8, 2.0), vz: -dir * rnd(0.4, 1.2),
          life: rnd(0.35, 0.6), s0: rnd(0.035, 0.05), s1: 0.02, g: -7.5, drag: 0.4,
          r: rnd(0.32, 0.44), gcol: rnd(0.6, 0.72), b: rnd(0.22, 0.3),
        });
      }
    } else if (Math.random() < 0.4 * k) {
      emit({
        x: x + j() * 0.06, y: 0.03, z: z + j() * 0.06,
        vx: j() * 0.5, vy: rnd(0.25, 0.7), vz: -dir * rnd(0.2, 0.7),
        life: rnd(0.25, 0.45), s0: 0.04, s1: rnd(0.09, 0.14), g: -2.6, drag: 1.8,
        r: 0.93, gcol: 0.95, b: 0.98,
      });
    }
  };

  // F9: skid mark on the floor along the slide segment (clay: long red-brown smear; hard: short pale scuff).
  const slideMark = (x0: number, z0: number, x1: number, z1: number): void => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const L = Math.hypot(dx, dz);
    if (L < 0.12 || L > 4) return;
    const rot = Math.atan2(-dz, dx); // local +x of the floor quad along the slide
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    if (surface === 'clay') {
      // Dragged skid marks from the feet, 7 s on the court: a wide soft smear plus two thinner parallel streaks
      // across the slide direction, like the tracks the owner asked for ("strisce da movimenti strisciati").
      const nx = -dz / L;
      const nz = dx / L;
      mark(cx, cz, 7, 7, 0.2, 0.56, 0.24, 0.125, L + 0.14, rot);
      mark(cx + nx * 0.085, cz + nz * 0.085, 7, 7, 0.07, 0.52, 0.23, 0.12, L + 0.02, rot);
      mark(cx - nx * 0.085, cz - nz * 0.085, 7, 7, 0.07, 0.52, 0.23, 0.12, L - 0.04, rot);
    } else if (surface === 'grass') mark(cx, cz, 4, 4, 0.15, 0.28, 0.31, 0.16, L, rot);
    // Hard / indoor: no skid streak at all (owner 28/12: no streaks on the cement after running or sliding).
    // torn surface particles kicked up along the slide
    const n = surface === 'clay' ? 6 : surface === 'grass' ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const u = (i + Math.random()) / n;
      const x = x0 + dx * u + rnd(-0.08, 0.08);
      const z = z0 + dz * u + rnd(-0.08, 0.08);
      if (surface === 'clay') {
        emit({
          x, y: 0.05, z, vx: rnd(-0.4, 0.4), vy: rnd(0.35, 0.95), vz: rnd(-0.4, 0.4),
          life: rnd(0.4, 0.75), s0: 0.045, s1: rnd(0.1, 0.16), g: -0.7, drag: 2.2,
          r: rnd(0.95, 1.0), gcol: rnd(0.54, 0.64), b: rnd(0.34, 0.44),
        });
      } else if (surface === 'grass') {
        emit({
          x, y: 0.04, z, vx: rnd(-1, 1), vy: rnd(0.8, 2.2), vz: rnd(-1, 1),
          life: rnd(0.35, 0.55), s0: 0.04, s1: 0.02, g: -7.5, drag: 0.4,
          r: 0.36, gcol: 0.66, b: 0.25,
        });
      } else {
        emit({
          x, y: 0.03, z, vx: rnd(-0.5, 0.5), vy: rnd(0.3, 0.8), vz: rnd(-0.5, 0.5),
          life: rnd(0.25, 0.4), s0: 0.035, s1: 0.1, g: -3, drag: 1.8,
          r: 0.93, gcol: 0.95, b: 0.98,
        });
      }
    }
  };

  // G2: the trail turns the colour of the shot quality (green / yellow / red) for `toneT` seconds after a human hit.
  let toneT = 0;
  const tone = { r: 1, g: 0.95, b: 0.78 };

  let gustT = 1; // V5: counter for the rare wind-blown red dust puffs on clay (1 = next event)

  const update = (a: EffectsInput, wind?: { x: number; z: number }): void => {
    const { dt, camera } = a;
    const wx = wind?.x ?? 0;
    const wz = wind?.z ?? 0;
    if (toneT > 0) toneT -= dt;
    const tinted = toneT > 0;

    // ---- Trail ----
    for (const p of pts) p.age += dt;
    while (pts.length > 0 && pts[0].age > TRAIL_AGE) pts.shift();
    const last = pts[pts.length - 1];
    // The ribbon is a broadcast-scale cue: very close to the ball (the 'contatto' replay close-up) it would read as a
    // solid white board, so it fades out under ~5 m and is gone within ~2.2 m of the camera (27/12).
    const camD = Math.hypot(camera.position.x - a.x, camera.position.y - a.y, camera.position.z - a.z);
    const near = Math.min(1, Math.max(0, (camD - 2.2) / 3));
    const moving = a.speed > 5 && a.y > 0.12 && near > 0.02;
    if (moving && (!last || Math.hypot(a.x - last.x, a.y - last.y, a.z - last.z) > 0.05)) {
      pts.push({ x: a.x, y: a.y, z: a.z, age: 0 });
      if (pts.length > TRAIL_N) pts.shift();
    }
    const n = pts.length;
    if (n >= 2 && moving) {
      const cam = camera.position;
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const p0 = pts[Math.max(0, i - 1)];
        const p1 = pts[Math.min(n - 1, i + 1)];
        dx.set(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z);
        dc.set(cam.x - p.x, cam.y - p.y, cam.z - p.z);
        side.crossVectors(dx, dc);
        const l = side.length();
        if (l > 1e-6) side.multiplyScalar(1 / l);
        else side.set(0, 0, 0);
        const u = i / (n - 1);
        const w = 0.055 * u ** 0.8 * near;
        const o = i * 6;
        trailPos[o] = p.x + side.x * w;
        trailPos[o + 1] = p.y + side.y * w;
        trailPos[o + 2] = p.z + side.z * w;
        trailPos[o + 3] = p.x - side.x * w;
        trailPos[o + 4] = p.y - side.y * w;
        trailPos[o + 5] = p.z - side.z * w;
        const alpha = 0.75 * (tinted ? 1.4 : 1) * u ** 1.5 * Math.min(1, (a.speed - 5) / 8) * near;
        const c = i * 8;
        const tr = tinted ? tone.r : 1.0;
        const tg = tinted ? tone.g : 0.95;
        const tb = tinted ? tone.b : 0.78;
        for (let k = 0; k < 2; k++) {
          trailCol[c + k * 4] = tr;
          trailCol[c + k * 4 + 1] = tg;
          trailCol[c + k * 4 + 2] = tb;
          trailCol[c + k * 4 + 3] = Math.min(1, alpha);
        }
      }
      (trailGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (trailGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
      trailGeo.setDrawRange(0, Math.max(0, (n - 1) * 6));
      trail.visible = true;
    } else {
      trail.visible = false;
    }

    // ---- Particles ----
    let dirtyP = false;
    for (let i = 0; i < MAX_P; i++) {
      const p = particles[i];
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        M.makeScale(0, 0, 0);
        pMesh.setMatrixAt(i, M);
        dirtyP = true;
        continue;
      }
      const damp = Math.max(0, 1 - p.drag * dt);
      // V5: dust is carried toward the wind speed (light grains more, heavy grit less)
      p.vx += (wx - p.vx) * p.windK * Math.min(1, dt * 2);
      p.vz += (wz - p.vz) * p.windK * Math.min(1, dt * 2);
      p.vx *= damp;
      p.vz *= damp;
      p.vy = p.vy * damp + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.02) {
        p.y = 0.02;
        p.vy = 0;
        p.vx *= 0.6;
        p.vz *= 0.6;
      }
      const t = 1 - p.life / p.max; // 0 -> 1
      const size = p.s0 + (p.s1 - p.s0) * t;
      const fade = Math.min(1, (1 - t) * 3.2);
      S.setScalar(size * fade);
      V.set(p.x, p.y, p.z);
      M.compose(V, camera.quaternion, S);
      pMesh.setMatrixAt(i, M);
      dirtyP = true;
    }
    if (dirtyP) pMesh.instanceMatrix.needsUpdate = true;
    if (pColorDirty && pMesh.instanceColor) {
      pMesh.instanceColor.needsUpdate = true;
      pColorDirty = false;
    }

    // ---- Marks ----
    let dirtyM = false;
    for (let i = 0; i < MAX_MARKS; i++) {
      const mk = marks[i];
      if (!mk.alive) continue;
      mk.life -= dt;
      if (mk.life <= 0) {
        mk.alive = false;
        M.makeScale(0, 0, 0);
        mMesh.setMatrixAt(i, M);
        dirtyM = true;
        continue;
      }
      const t = 1 - mk.life / mk.max;
      const grow = 0.75 + 0.45 * Math.min(1, t * 6);
      const fade = Math.min(1, mk.life / (mk.max * 0.3)); // shrink out at the end
      S.set(mk.len * grow * fade, 1, mk.w * grow * fade);
      V.set(mk.x, 0.008 + i * 0.0006, mk.z);
      if (mk.rot !== 0) QM.setFromAxisAngle(Y_AXIS, mk.rot);
      else QM.copy(Q_ID);
      M.compose(V, QM, S);
      mMesh.setMatrixAt(i, M);
      dirtyM = true;
    }
    if (dirtyM) mMesh.instanceMatrix.needsUpdate = true;
    if (mColorDirty && mMesh.instanceColor) {
      mMesh.instanceColor.needsUpdate = true;
      mColorDirty = false;
    }
    // V5: rare small puff of red clay dust lifted by a gust, drifting downwind (clay only).
    if (footDust) {
      gustT -= dustPuffRate(Math.hypot(wx, wz)) * dt;
      if (gustT <= 0) {
        gustT = 1;
        footDust.gust(rnd(-11, 11), rnd(-5.5, 5.5), wx, wz, 1);
      }
      footDust.update(dt, camera, wind);
    }
  };

  return {
    update,
    bounce: spawnBounce,
    setMarks(on: boolean) {
      marksOn = on;
    },
    slideDust,
    slideMark,
    setWear(w: number) {
      surfaceWear = Math.min(1, Math.max(0, w));
    },
    clearMarks() {
      for (let i = 0; i < MAX_MARKS; i++) {
        marks[i]!.alive = false;
        mMesh.setMatrixAt(i, ZERO);
      }
      mMesh.instanceMatrix.needsUpdate = true;
    },
    trailTone(hex: string, seconds: number) {
      const n = parseInt(hex.replace('#', ''), 16);
      if (Number.isFinite(n)) {
        tone.r = ((n >> 16) & 255) / 255;
        tone.g = ((n >> 8) & 255) / 255;
        tone.b = (n & 255) / 255;
      }
      toneT = Math.max(0, seconds);
    },
  };
}

const Q_ID = new THREE.Quaternion();
const QM = new THREE.Quaternion();
const Y_AXIS = new THREE.Vector3(0, 1, 0);

// Flowering oleander bushes round the green club bowl of the Circolo dei Pini (owner's reference terra/02).
// 29/12: the painted canvas-card cypresses and palms are gone — the garden trees are real CC0 Poly Haven scans
// now (olives.ts: island trees 01/02/03; pines.ts: pine 01). Only these low oleander bushes stay as painted
// crossed cards (pink blossom clusters over the green foliage): one InstancedMesh, 1 draw call, no shadows.
import * as THREE from 'three';
import { WIND } from '../config.ts';
import { applyWind } from './windVegetation.ts';

export type PlantKind = 'oleander';
export type PlantSpot = { kind: PlantKind; x: number; z: number; h: number };
const olea = (x: number, z: number, h: number): PlantSpot => ({ kind: 'oleander', x, z, h });

/**
 * Every bush stands outside the club bowl (outer walls at x +29.55 / -26.15, z +-19.85): just behind the walls
 * (tall bushes), rows behind both long sides, lower bushes further out. No bush stands in the narrow sight
 * corridor of the Lontana and TV alta cameras (near end, |z| < 7).
 */
export const PLANTS: PlantSpot[] = [
  // ---- Tall oleanders just behind the walls (pink heads over the parapets) ----
  olea(43.9, 19.0, 6.0), olea(44.0, 6.9, 6.4), olea(44.0, -7.2, 6.5), olea(43.9, -18.4, 5.9), olea(44.4, 14.4, 5.6), olea(44.2, -13.8, 5.8),
  olea(22.4, 30.0, 5.8), olea(10.2, 29.9, 6.2), olea(-6.8, 30.0, 5.6), olea(-15.0, 29.9, 6.4), olea(-24.0, 30.1, 5.8),
  olea(22.6, -30.1, 6.0), olea(9.4, -30.0, 6.3), olea(-6.6, -30.0, 5.7), olea(-14.6, -30.1, 6.1), olea(-23.6, -30.3, 5.6),
  olea(-35.2, 14.0, 5.0), olea(-35.4, 3.0, 5.2), olea(-35.3, -8.4, 4.9), olea(-35.2, -16.2, 5.0),
  // ---- Lower bushes further out ----
  olea(45.6, 21.2, 2.8), olea(42.0, 23.2, 2.6), olea(47.2, -20.6, 2.9), olea(41.6, -23.0, 2.6),
  olea(-27.2, 31.1, 2.7), olea(-28.8, -30.1, 2.6), olea(23.0, 34.1, 2.9), olea(4.0, 35.1, 2.8), olea(-10.0, 34.7, 2.7),
  olea(17.0, -33.7, 2.8), olea(2.0, -34.7, 2.9), olea(-15.0, -34.1, 2.7), olea(-38.9, 12.6, 2.6), olea(-39.3, -12.0, 2.8),
  olea(50.4, 21.4, 3.0), olea(50.8, -20.8, 2.9),
];

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function dab(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot: number, fill: string): void {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  g.fill();
}

/** Oleander in bloom: rounded green bush with clusters of pink blossoms over the upper two thirds. */
function oleanderTexture(rnd: () => number): THREE.CanvasTexture {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const g = cv.getContext('2d')!;
  const ccx = S / 2;
  const ccy = S * 0.56;
  const cols = ['#1d3317', '#26421c', '#315323', '#3d642b', '#4b7433', '#5d863c'];
  for (let i = 0; i < 1300; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = Math.sqrt(rnd());
    const x = ccx + Math.cos(a) * rad * 122;
    const y = ccy + Math.sin(a) * rad * 108;
    if (y > 252) continue;
    const ci = Math.max(0, Math.min(cols.length - 1, Math.floor((0.15 + 0.55 * rad + (rnd() - 0.5) * 0.6) * cols.length)));
    const r = 4 + rnd() * 6;
    dab(g, x, y, r, r * (0.6 + rnd() * 0.3), rnd() * Math.PI, cols[ci]!);
  }
  const pinks = ['#d85c8a', '#e77ea6', '#f09ab9', '#f6bfd4', '#c94b7c'];
  for (let c = 0; c < 34; c++) {
    const a = rnd() * Math.PI * 2;
    const rad = Math.sqrt(rnd()) * 0.92;
    const px = ccx + Math.cos(a) * rad * 112;
    const py = ccy - 12 + Math.sin(a) * rad * 92;
    if (py < 14) continue;
    const n = 8 + Math.floor(rnd() * 8);
    for (let k = 0; k < n; k++) {
      const fa = rnd() * Math.PI * 2;
      const fr = rnd() * 15;
      const r = 3 + rnd() * 3.2;
      dab(g, px + Math.cos(fa) * fr, py + Math.sin(fa) * fr * 0.8, r, r * 0.85, fa, pinks[Math.floor(rnd() * pinks.length)]!);
      if (rnd() < 0.4) dab(g, px + Math.cos(fa) * fr, py + Math.sin(fa) * fr * 0.8, r * 0.35, r * 0.35, 0, '#fbe2ec');
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** n crossed vertical cards on a unit square (x -0.5..0.5, y 0..1), both faces with the same sky-ish normal. */
function crossedGeometry(n: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const corners: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const vert = (k: number, c: number, flipped: boolean): void => {
    const a = (k / n) * Math.PI;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const [u, v] = corners[c]!;
    const sx = (u - 0.5) * (flipped ? -1 : 1);
    pos.push(sx * dx, v, sx * dz);
    const nl = Math.hypot(0.5, 1, 0.5);
    nor.push((-dz * 0.5) / nl, 1 / nl, (dx * 0.5) / nl);
    uv.push(u, v);
  };
  for (let k = 0; k < n; k++) {
    for (const flipped of [false, true]) {
      for (const i of flipped ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) vert(k, i, flipped);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** Add the flowering oleanders of the Circolo dei Pini to `court`. */
export function addMediterranean(court: THREE.Group): void {
  const rnd = seeded(9157);
  const group = new THREE.Group();
  group.name = 'club-garden';
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const P = new THREE.Vector3();
  const S = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  const C = new THREE.Color();

  const oleander = PLANTS.filter((p) => p.kind === 'oleander');
  const aspect = 0.86;
  const mat = new THREE.MeshStandardMaterial({ map: oleanderTexture(rnd), alphaTest: 0.42, roughness: 0.88, metalness: 0 });
  applyWind(mat, WIND.profiles.oleander); // V1: the bush cards bend and flutter with the shared wind
  const im = new THREE.InstancedMesh(crossedGeometry(3), mat, oleander.length);
  oleander.forEach((s, i) => {
    Q.setFromAxisAngle(Y, rnd() * Math.PI * 2);
    M.compose(P.set(s.x, 0, s.z), Q, S.set(s.h * aspect, s.h, s.h * aspect));
    im.setMatrixAt(i, M);
    const t = 0.84 + rnd() * 0.3;
    im.setColorAt(i, C.setRGB(t * (0.93 + rnd() * 0.12), t, t * 0.88));
  });
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.castShadow = false;
  im.receiveShadow = false;
  im.name = 'med-oleander';
  im.computeBoundingSphere();
  if (im.boundingSphere) im.boundingSphere.radius += 0.35; // V1: room for the wind bend
  group.add(im);
  court.add(group);
}

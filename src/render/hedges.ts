// Clipped hedges: the four open corners of the Club del giardino (erba) and, from Tappa 12, the parterre beds in
// front of the Grande catino club house (cemento, hardClub.ts) through the shared buildHedgeBlocks().
// 3D photo-real foliage (Tappa 9, parte 2; Tappa 11: more compact, irregular clipped shape with a fine leafy
// fringe instead of big protruding twigs).
// Core: the corner masses as rounded, slightly lumpy boxes (same places and sizes as before) wrapped in a foliage
// photo tile (textures/hedgeleaf-{color,normal}.webp), made with real photo leaves of Poly Haven "Shrub 04" (CC0).
// The surface bulges in and out a few centimetres with smooth 3D noise and the top line rises and falls a little,
// so the hedge reads as a hand-clipped yew hedge, compact but not a perfect box.
// Foliage: instanced 3D sprig cards (three crossed alpha planes each: textures/hedgespray-color.webp, four dense
// tufts of small photo leaves, Tappa 11) set mostly inside the surface: only a short fringe of leaves stands out
// of the clipped faces and of the top rim, small and dense, so the outline stays neat and irregular at once.
// Triangles stay tiny (six per sprig).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { boxUV } from './pbr.ts';
import { INNERS, RECT_GAP } from './bowlPlan.ts';
import { WIND } from '../config.ts';
import { applyWind } from './windVegetation.ts';

const HEDGE_TILE = 1.15; // metres covered by one foliage photo tile
const SPRAYS = 4; // 2 x 2 cells in the spray atlas
const CORE_RADIUS = 0.36; // rounded edge of the clipped blocks (m)

export type HedgeBlock = { x: number; z: number; w: number; d: number; h: number };
/** A placed sprig: position, growth direction (leaning out), height (m) and sideways widening. */
type Sprig = { x: number; y: number; z: number; dx: number; dy: number; dz: number; s: number; wide: number };

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function loadTex(url: string, srgb: boolean): Promise<THREE.Texture | null> {
  return new THREE.TextureLoader()
    .loadAsync(url)
    .then((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    })
    .catch(() => null);
}

/**
 * Three crossed 1 m x 1 m quads (Y up, feet on the origin) with the UVs of one atlas cell. Tappa 11: every quad is
 * doubled back to back (two single-sided faces, normals up on both), so the material can stay FrontSide and the
 * leaves are lit from above on both sides (with DoubleSide three.js flips the normal on the back face and the
 * cards turned away from the sun went black). Twelve triangles per tuft.
 */
function sprigGeometry(cell: number): THREE.BufferGeometry {
  const col = cell % 2;
  const row = Math.floor(cell / 2);
  const u0 = col * 0.5;
  const v1 = 1 - row * 0.5; // image top row (cell 0, 1) sits at high v: TextureLoader flips Y
  const u1 = u0 + 0.5;
  const v0 = v1 - 0.5;
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const yaw = (k * Math.PI) / 3;
    const cx = Math.cos(yaw) * 0.5;
    const cz = Math.sin(yaw) * 0.5;
    // corners: bottom-left, bottom-right, top-right, top-left; two triangles each way (front, then reversed)
    const p: [number, number, number][] = [[-cx, 0, -cz], [cx, 0, cz], [cx, 1, cz], [-cx, 1, -cz]];
    const uv: [number, number][] = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    const tris = [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2];
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(tris.length * 3);
    const uvs = new Float32Array(tris.length * 2);
    const nrm = new Float32Array(tris.length * 3);
    tris.forEach((c, i) => {
      pos.set(p[c]!, i * 3);
      uvs.set(uv[c]!, i * 2);
      nrm[i * 3 + 1] = 1;
    });
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    parts.push(geo);
  }
  const merged = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return merged;
}

/** True when the point (x, z) lies under another block that is at least as tall as `self` (so a sprig there is hidden). */
function covered(blocks: HedgeBlock[], self: HedgeBlock, x: number, z: number): boolean {
  for (const o of blocks) {
    if (o === self || o.h < self.h - 0.05) continue;
    if (Math.abs(x - o.x) < o.w / 2 - 0.2 && Math.abs(z - o.z) < o.d / 2 - 0.2) return true;
  }
  return false;
}

/**
 * Sprig places of one block (Tappa 11): a tight grid on the top face and three close rows on the sides. Every card
 * starts 15-18 cm INSIDE the foliage surface and is shorter than before (32-48 cm instead of 60-84 cm), so only a
 * fine irregular fringe of leaves shows out of the clipped hedge (about 15-25 cm, was up to 55 cm).
 */
function placeBlock(blocks: HedgeBlock[], b: HedgeBlock, rnd: () => number, out: Sprig[]): void {
  const stepT = 0.56;
  const nx = Math.max(2, Math.round((b.w - 0.9) / stepT) + 1);
  const nz = Math.max(2, Math.round((b.d - 0.9) / stepT) + 1);
  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      const fx = ix / (nx - 1);
      const fz = iz / (nz - 1);
      const x = b.x + (fx - 0.5) * (b.w - 0.8) + (rnd() - 0.5) * 0.22;
      const z = b.z + (fz - 0.5) * (b.d - 0.8) + (rnd() - 0.5) * 0.22;
      if (covered(blocks, b, x, z)) continue;
      // lean toward the nearest edge: straight up in the middle, tilted outward along the rim
      const ox = (x - b.x) / (b.w / 2);
      const oz = (z - b.z) / (b.d / 2);
      const lx = Math.sign(ox) * Math.pow(Math.abs(ox), 2.6) * 0.55;
      const lz = Math.sign(oz) * Math.pow(Math.abs(oz), 2.6) * 0.55;
      out.push({ x, y: b.h - 0.17, z, dx: lx, dy: 1, dz: lz, s: 0.32 + rnd() * 0.12, wide: 1.08 });
    }
  }
  const stepS = 0.6;
  for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const half = (ux !== 0 ? b.d : b.w) / 2 - 0.32;
    const n = Math.max(2, Math.round((half * 2) / stepS) + 1);
    for (const row of [0.42, 0.68, 0.9]) {
      for (let i = 0; i < n; i++) {
        const p = -half + (i / (n - 1)) * half * 2 + (rnd() - 0.5) * 0.24;
        const y = row * b.h - 0.24;
        // base 22 cm inside the face: the tuft grows through the clipped surface, only its tips stand out
        const x = b.x + ux * (b.w / 2 - 0.22) + (uz !== 0 ? p : 0);
        const z = b.z + uz * (b.d / 2 - 0.22) + (ux !== 0 ? p : 0);
        if (covered(blocks, b, x + ux * 0.3, z + uz * 0.3)) continue;
        const tilt = 0.06 + rnd() * 0.16; // radians above horizontal: short fringe, more outward than upward
        out.push({ x, y, z, dx: ux, dy: Math.sin(tilt) / Math.cos(tilt), dz: uz, s: 0.3 + rnd() * 0.12, wide: 0.95 });
      }
    }
  }
}

/**
 * Build a group of clipped 3D hedges from arbitrary blocks: photo foliage core (lumpy rounded boxes wrapped in the
 * leaf photo tile) plus the instanced fine-leaf sprig fringe. Shared by the Club del giardino corners (addHedges)
 * and the Grande catino club house (hardClub.ts, Tappa 12).
 */
export async function buildHedgeBlocks(blocks: HedgeBlock[], base: string, name: string, seed = 9173): Promise<THREE.Group> {
  const [leafMap, leafNormal, sprayMap] = await Promise.all([
    loadTex(`${base}textures/hedgeleaf-color.webp`, true),
    loadTex(`${base}textures/hedgeleaf-normal.webp`, false),
    loadTex(`${base}textures/hedgespray-color.webp`, true),
  ]);
  const group = new THREE.Group();
  group.name = name;
  const rnd = seeded(seed);

  // ---- Core: rounded, lumpy clipped blocks with the foliage photo tile (UVs in metres by box projection). ----
  const parts: THREE.BufferGeometry[] = [];
  for (const b of blocks) {
    const src = new RoundedBoxGeometry(b.w, b.h, b.d, 5, CORE_RADIUS);
    const geo = src.index ? src.toNonIndexed() : src;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const seed = b.x * 0.37 + b.z * 0.19;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      // Clipped-yew relief (Tappa 11): smooth 3D noise bulges the surface in and out, more than the old 5%,
      // so the outline is visibly irregular; the top line also rises and falls a little along the hedge.
      const n =
        Math.sin(px * 1.5 + py * 1.3 + seed) * Math.cos(pz * 1.8 - py * 0.9 + seed) +
        0.55 * Math.sin(px * 3.5 + pz * 3.1 + py * 2.3) +
        0.3 * Math.sin(px * 6.3 - pz * 5.2 + py * 4.1 + seed);
      const k = 1 + 0.058 * n;
      const top = py > 0 ? Math.min(1, py / (b.h / 2)) : 0;
      const hi = top * top * (0.07 * Math.sin(px * 1.15 + pz * 1.4 + seed) + 0.03 * Math.sin(px * 2.7 - pz * 2.15));
      pos.setXYZ(i, px * k, py + hi, pz * k);
      // tone: darker at the foot where the hedge shades itself, full photo colour at the top, a little mottling
      const t = Math.max(0, Math.min(1, (py + b.h / 2) / b.h));
      const m = (0.55 + 0.45 * t * t * (3 - 2 * t)) * (1 + 0.09 * Math.sin(px * 7.1 + py * 4.3 + pz * 6.3));
      col[i * 3] = m * 0.95;
      col[i * 3 + 1] = m;
      col[i * 3 + 2] = m * 0.94;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(boxUV(pos.array as Float32Array, HEDGE_TILE), 2));
    geo.translate(b.x, b.h / 2 - 0.05, b.z);
    parts.push(geo);
  }
  const core = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  if (core) {
    const mat = new THREE.MeshStandardMaterial({
      map: leafMap,
      normalMap: leafNormal,
      color: leafMap ? 0xffffff : 0x3f6f44,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0,
    });
    if (leafNormal) mat.normalScale.set(1.05, 1.05);
    const mesh = new THREE.Mesh(core, mat);
    mesh.name = `${name}-core`;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // ---- Foliage: small instanced tufts (three crossed alpha planes, four dense fine-leaf variants). ----
  if (sprayMap) {
    const lists: Sprig[][] = Array.from({ length: SPRAYS }, () => []);
    for (const b of blocks) {
      const tmp: Sprig[] = [];
      placeBlock(blocks, b, rnd, tmp);
      for (const s of tmp) lists[Math.floor(rnd() * SPRAYS) % SPRAYS]!.push(s);
    }
    const M = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    const Q2 = new THREE.Quaternion();
    const P = new THREE.Vector3();
    const S = new THREE.Vector3();
    const D = new THREE.Vector3();
    const Y = new THREE.Vector3(0, 1, 0);
    const C = new THREE.Color();
    lists.forEach((list, vi) => {
      if (list.length === 0) return;
      const mat = new THREE.MeshStandardMaterial({
        map: sprayMap,
        alphaTest: 0.42, // crisp leaf cutout, depth written, no sorting
        transparent: false,
        side: THREE.FrontSide, // both faces are real quads with normals up: lit leaves on both sides
        roughness: 0.86,
        metalness: 0,
      });
      applyWind(mat, WIND.profiles.hedge); // V1: only the sprig fringe flutters; the clipped core stays still
      const im = new THREE.InstancedMesh(sprigGeometry(vi), mat, list.length);
      list.forEach((s, i) => {
        Q.setFromUnitVectors(Y, D.set(s.dx, s.dy, s.dz).normalize());
        Q2.setFromAxisAngle(Y, rnd() * Math.PI * 2); // spin the tuft round its own growth axis
        Q.multiply(Q2);
        M.compose(P.set(s.x, s.y, s.z), Q, S.set(s.s * s.wide, s.s, s.s * s.wide));
        im.setMatrixAt(i, M);
        // slight tone differences tuft by tuft; the photo leaf colours stay
        const t = 0.94 + 0.16 * ((i * 7 + vi * 3) % 9) / 9;
        im.setColorAt(i, C.setRGB(t * 0.97, t, t * 0.9));
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = false;
      im.receiveShadow = true;
      im.name = `${name}-sprigs-${vi}`;
      im.computeBoundingSphere();
      if (im.boundingSphere) im.boundingSphere.radius += 0.25; // V1: room for the sprig flutter
      group.add(im);
    });
  }
  return group;
}

/** Add the four corner hedges of the Club del giardino to `court` (photo foliage core + instanced 3D sprigs). */
export async function addHedges(court: THREE.Group, base: string): Promise<void> {
  const hx = INNERS.rectangle.x; // Club del giardino front wall line (A6)
  const hz = INNERS.rectangle.z;
  const g = RECT_GAP;
  // Per corner, in the quadrant (sx, sz): [|x| centre, |z| centre, size along x, size along z, height].
  // The three blocks overlap a little so each corner is one continuous clipped hedge, the corner block tallest.
  const local: [number, number, number, number, number][] = [
    [hx - g / 2 + 0.4, hz + 3.65, 4.5, 6.0, 2.45], // beside the long-side stand end
    [hx + 3.25, hz - g / 2 + 0.4, 5.5, 4.5, 2.45], // beside the end stand
    [hx + 2.65, hz + 2.825, 4.7, 4.95, 2.8], // the open corner itself
  ];
  const blocks: HedgeBlock[] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const [lx, lz, w, d, h] of local) blocks.push({ x: sx * lx, z: sz * lz, w, d, h });
  court.add(await buildHedgeBlocks(blocks, base, 'club-hedges', 9173));
}

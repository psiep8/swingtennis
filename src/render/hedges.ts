// Clipped hedges of the four open corners of the Club del giardino (erba): 3D photo-real foliage (Tappa 9, parte 2).
// Core: the corner masses as rounded, bumpy boxes (same places, sizes and heights as before) wrapped in a foliage
// photo tile (textures/hedgeleaf-{color,normal}.webp), made with real photo leaves of Poly Haven "Shrub 04" (CC0).
// Foliage: hundreds of instanced 3D sprig cards (three crossed alpha planes each: textures/hedgespray-color.webp,
// four leafy sprays built with the same photo leaves) spread over the tops, the sides and the edges, leaning
// outward, so the hedge outline is irregular and leafy instead of a smooth green box. No flat vertex-coloured
// green boxes any more; triangles stay tiny (six per sprig).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { boxUV } from './pbr.ts';
import { INNERS, RECT_GAP } from './bowlPlan.ts';

const HEDGE_TILE = 1.15; // metres covered by one foliage photo tile
const SPRAYS = 4; // 2 x 2 cells in the spray atlas

type Block = { x: number; z: number; w: number; d: number; h: number };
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

/** Three crossed 1 m x 1 m quads (Y up, feet on the origin) with the UVs of one atlas cell; normals up, soft light. */
function sprigGeometry(cell: number): THREE.BufferGeometry {
  const col = cell % 2;
  const row = Math.floor(cell / 2);
  const u0 = col * 0.5;
  const v1 = 1 - row * 0.5; // image top row (cell 0, 1) sits at high v: TextureLoader flips Y
  const u1 = u0 + 0.5;
  const v0 = v1 - 0.5;
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const g = new THREE.BufferGeometry();
    const yaw = (k * Math.PI) / 3;
    const cx = Math.cos(yaw) * 0.5;
    const cz = Math.sin(yaw) * 0.5;
    // quad corners: bottom-left, bottom-right, top-right, top-left (two triangles)
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-cx, 0, -cz, cx, 0, cz, cx, 1, cz, -cx, 0, -cz, cx, 1, cz, -cx, 1, -cz]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1]), 2));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
    parts.push(g);
  }
  const merged = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return merged;
}

/** True when the point (x, z) lies under another block that is at least as tall as `self` (so a sprig there is hidden). */
function covered(blocks: Block[], self: Block, x: number, z: number): boolean {
  for (const o of blocks) {
    if (o === self || o.h < self.h - 0.05) continue;
    if (Math.abs(x - o.x) < o.w / 2 - 0.2 && Math.abs(z - o.z) < o.d / 2 - 0.2) return true;
  }
  return false;
}

/** Sprig places of one block: a grid on the top face (leaning outward near the edges) and three rows on the sides. */
function placeBlock(blocks: Block[], b: Block, rnd: () => number, out: Sprig[]): void {
  const stepT = 0.82;
  const nx = Math.max(2, Math.round((b.w - 0.8) / stepT) + 1);
  const nz = Math.max(2, Math.round((b.d - 0.8) / stepT) + 1);
  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      const fx = ix / (nx - 1);
      const fz = iz / (nz - 1);
      const x = b.x + (fx - 0.5) * (b.w - 0.6) + (rnd() - 0.5) * 0.34;
      const z = b.z + (fz - 0.5) * (b.d - 0.6) + (rnd() - 0.5) * 0.34;
      if (covered(blocks, b, x, z)) continue;
      // lean toward the nearest edge: straight in the middle, tilted outward along the rim
      const ox = (x - b.x) / (b.w / 2);
      const oz = (z - b.z) / (b.d / 2);
      const lx = Math.sign(ox) * Math.pow(Math.abs(ox), 2.2) * 0.6;
      const lz = Math.sign(oz) * Math.pow(Math.abs(oz), 2.2) * 0.6;
      out.push({ x, y: b.h - 0.12, z, dx: lx, dy: 1, dz: lz, s: 0.68 + rnd() * 0.26, wide: 1.05 });
    }
  }
  const stepS = 0.78;
  for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const half = (ux !== 0 ? b.d : b.w) / 2 - 0.35;
    const n = Math.max(2, Math.round((half * 2) / stepS) + 1);
    for (const row of [0.3, 0.56, 0.82]) {
      for (let i = 0; i < n; i++) {
        const p = -half + (i / (n - 1)) * half * 2 + (rnd() - 0.5) * 0.3;
        const y = row * b.h - 0.25;
        // base a hair inside the face, so the leaves stand out of the clipped side
        const x = b.x + ux * (b.w / 2 - 0.12) + (uz !== 0 ? p : 0);
        const z = b.z + uz * (b.d / 2 - 0.12) + (ux !== 0 ? p : 0);
        if (covered(blocks, b, x + ux * 0.35, z + uz * 0.35)) continue;
        const tilt = 0.14 + rnd() * 0.4; // radians above horizontal: sprigs grow outward and up
        out.push({ x, y, z, dx: ux, dy: Math.sin(tilt) / Math.cos(tilt), dz: uz, s: 0.6 + rnd() * 0.24, wide: 1.1 });
      }
    }
  }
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
  const blocks: Block[] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const [lx, lz, w, d, h] of local) blocks.push({ x: sx * lx, z: sz * lz, w, d, h });

  const [leafMap, leafNormal, sprayMap] = await Promise.all([
    loadTex(`${base}textures/hedgeleaf-color.webp`, true),
    loadTex(`${base}textures/hedgeleaf-normal.webp`, false),
    loadTex(`${base}textures/hedgespray-color.webp`, true),
  ]);
  const group = new THREE.Group();
  group.name = 'club-hedges';
  const rnd = seeded(9173);

  // ---- Core: rounded, bumpy blocks with the foliage photo tile (UVs in metres by box projection). ----
  const parts: THREE.BufferGeometry[] = [];
  for (const b of blocks) {
    const src = new RoundedBoxGeometry(b.w, b.h, b.d, 4, 0.46);
    const geo = src.index ? src.toNonIndexed() : src;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      // Leafy relief: smooth 3D noise pushing the surface in and out a few centimetres (same at shared vertices: no cracks).
      const n = Math.sin(px * 2.3 + py * 1.9) * Math.cos(pz * 2.7 - py * 1.3) + 0.5 * Math.sin(px * 5.2 + pz * 4.6 + py * 3.1);
      const k = 1 + 0.05 * n;
      pos.setXYZ(i, px * k, py, pz * k);
      // tone: darker at the foot where the hedge shades itself, full photo colour at the top, a little mottling
      const t = Math.max(0, Math.min(1, (py + b.h / 2) / b.h));
      const m = (0.55 + 0.45 * t * t * (3 - 2 * t)) * (1 + 0.07 * Math.sin(px * 7.1 + py * 4.3 + pz * 6.3));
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
    if (leafNormal) mat.normalScale.set(0.9, 0.9);
    const mesh = new THREE.Mesh(core, mat);
    mesh.name = 'club-hedges-core';
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // ---- Foliage: instanced 3D sprig cards (three crossed alpha planes, four spray variants from the atlas). ----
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
        side: THREE.DoubleSide,
        roughness: 0.86,
        metalness: 0,
      });
      const im = new THREE.InstancedMesh(sprigGeometry(vi), mat, list.length);
      list.forEach((s, i) => {
        Q.setFromUnitVectors(Y, D.set(s.dx, s.dy, s.dz).normalize());
        Q2.setFromAxisAngle(Y, rnd() * Math.PI * 2); // spin the spray round its own growth axis
        Q.multiply(Q2);
        M.compose(P.set(s.x, s.y, s.z), Q, S.set(s.s * s.wide, s.s, s.s * s.wide));
        im.setMatrixAt(i, M);
        // slight tone differences sprig by sprig; the photo leaf colours stay
        const t = 0.86 + 0.2 * ((i * 7 + vi * 3) % 9) / 9;
        im.setColorAt(i, C.setRGB(t * 0.97, t, t * 0.9));
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = false;
      im.receiveShadow = true;
      im.name = `club-hedges-sprigs-${vi}`;
      im.computeBoundingSphere();
      group.add(im);
    });
  }
  court.add(group);
}

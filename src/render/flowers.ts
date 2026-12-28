// Flower beds of the four open corners of the Club del giardino (erba), Tappa 11. Real grass courts have clipped
// hedges and colourful borders at the corners: here an L-shaped raised bed of dark soil (Poly Haven
// "Brown Mud Leaves 01" photo, CC0) with a low brick kerb wraps the outer faces of each corner hedge, a soil pocket
// with three clipped box balls fills the space between hedge and bed, and hundreds of real 3D photo-scanned flowers
// (Poly Haven "Celandine 01", "Periwinkle Plant", "Flower Gazania", CC0; simplified GLBs in models/nature/) grow
// along the border in patches of yellow, blue-violet and orange. Every flower mesh is an InstancedMesh per part,
// like the garden trees of backdrop.ts; no flat flower cards.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bakedGeometry, gltfLoader } from './gltf.ts';
import { boxUV, loadPbrKinds, pbrMaterial, PBR_TILES, type PbrLibrary } from './pbr.ts';
import { INNERS, RECT_GAP } from './bowlPlan.ts';

export const FLOWER_KINDS = ['soil'] as const;
const SOIL = 0xb8a892; // warm dark soil tint on the photo
const KERB = 0xcdb79c; // pale brick kerb
const FLOWER_FILES = ['flowers-celandine.glb', 'flowers-periwinkle.glb', 'flowers-gazania.glb'] as const;

/** One species of flowers: its plant variants (each normalised to 1 m tall, feet on the origin) and materials. */
type Species = { parts: { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }[] };
type BedBox = { w: number; h: number; d: number; x: number; y: number; z: number };

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Load one Poly Haven flower collection: each mesh node is a separate plant variant, baked and normalised. */
async function loadSpecies(base: string, file: string): Promise<Species | null> {
  const gltf = await gltfLoader()
    .loadAsync(`${base}models/nature/${file}`)
    .catch(() => null);
  if (!gltf) return null;
  gltf.scene.updateMatrixWorld(true);
  const raw: { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }[] = [];
  gltf.scene.traverse((n) => {
    const m = n as THREE.Mesh;
    if (!m.isMesh) return;
    raw.push({ geo: bakedGeometry(m.geometry, m.matrixWorld), mat: m.material as THREE.MeshStandardMaterial });
  });
  const parts: Species['parts'] = [];
  for (const r of raw) {
    const geo = r.geo;
    geo.computeBoundingBox();
    const box = geo.boundingBox!;
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    const H = Math.max(0.02, size.y);
    geo.translate(-c.x, -box.min.y, -c.z);
    geo.scale(1 / H, 1 / H, 1 / H);
    const mat = r.mat.clone();
    mat.transparent = false; // the plant polygons are already cut out: opaque, depth written, no sorting
    mat.alphaTest = 0;
    mat.side = THREE.DoubleSide;
    mat.roughness = 0.74;
    mat.metalness = 0;
    if (mat.map) mat.map.anisotropy = 4;
    parts.push({ geo, mat });
  }
  return parts.length > 0 ? { parts } : null;
}

/** Add the corner flower beds, box balls and real 3D flowers to `court` (Club del giardino). */
export async function addCornerFlowers(court: THREE.Group, base: string, pbr: PbrLibrary = {}): Promise<void> {
  const hx = INNERS.rectangle.x;
  const hz = INNERS.rectangle.z;
  const g = RECT_GAP;
  const lib = await loadPbrKinds(base, FLOWER_KINDS);
  const brick = pbr.brick ?? lib.soil;
  const [sp0, sp1, sp2, leafMap, leafNormal] = await Promise.all([
    loadSpecies(base, FLOWER_FILES[0]),
    loadSpecies(base, FLOWER_FILES[1]),
    loadSpecies(base, FLOWER_FILES[2]),
    new THREE.TextureLoader().loadAsync(`${base}textures/hedgeleaf-color.webp`).catch(() => null),
    new THREE.TextureLoader().loadAsync(`${base}textures/hedgeleaf-normal.webp`).catch(() => null),
  ]);
  for (const t of [leafMap, leafNormal]) {
    if (!t) continue;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
  }
  if (leafMap) leafMap.colorSpace = THREE.SRGBColorSpace;
  const species = [sp0, sp1, sp2];
  const group = new THREE.Group();
  group.name = 'club-corner-flowers';
  const rnd = seeded(4112);

  // ---- Beds and kerbs, in the (+x, +z) quadrant then mirrored to the four corners. ----
  // The hedge blocks of hedges.ts fill x 16.95..26.9, z 9.95..18.65: the bed wraps their outer faces.
  const AX0 = hx - g / 2 + 0.4 - 4.1; // 16.8
  const AZ0 = hz + 3.65 + 3.0 + 0.2; // 18.85
  const BX1 = hx + 3.25 + 2.75 + 0.41; // 28.11 (outer edge of the end-side leg)
  const BZ0 = hz - g / 2 + 0.4 - 2.25 - 0.25; // 9.7
  const BW = 0.86;
  const BH = 0.16;
  const soilBoxes: BedBox[] = [];
  const kerbBoxes: BedBox[] = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const S = (x: number, z: number): [number, number] => [sx * x, sz * z];
      const add = (list: BedBox[], w: number, h: number, d: number, x: number, y: number, z: number): void => {
        const [px, pz] = S(x, z);
        list.push({ w, h, d, x: px, y, z: pz });
      };
      // Leg A along the long-side hedge face, leg B along the end-side hedge face, corner C, pocket P.
      add(soilBoxes, BX1 - BW - AX0, BH, BW, (AX0 + BX1 - BW) / 2, BH / 2, AZ0 + BW / 2);
      add(soilBoxes, BW, BH, AZ0 - BZ0, BX1 - BW / 2, BH / 2, (BZ0 + AZ0) / 2);
      add(soilBoxes, BW, BH, BW, BX1 - BW / 2, BH / 2, AZ0 + BW / 2);
      add(soilBoxes, 5.2, 0.07, 1.35, 24.1, 0.035, AZ0 - 0.65);
      // Brick kerb on the two outer sides and at the two open ends (4 cm above the soil).
      const KH = 0.2;
      add(kerbBoxes, BX1 + 0.1 - AX0 + 0.09, KH, 0.09, (AX0 + BX1 + 0.1) / 2 - 0.045, KH / 2, AZ0 + BW + 0.045);
      add(kerbBoxes, 0.09, KH, AZ0 + BW + 0.09 - BZ0, BX1 + 0.045 - 0.09, KH / 2, (BZ0 + AZ0 + BW) / 2);
      add(kerbBoxes, 0.09, KH, BW + 0.09, AX0 - 0.045, KH / 2, AZ0 + BW / 2 + 0.045);
      add(kerbBoxes, BW + 0.1, KH, 0.09, BX1 - BW / 2, KH / 2, BZ0 - 0.045);
    }
  }
  const boxesGeo = (boxes: BedBox[], tile: number): THREE.BufferGeometry | null => {
    const parts = boxes.map((b) => {
      const geo = new THREE.BoxGeometry(b.w, b.h, b.d).translate(b.x, b.y, b.z).toNonIndexed();
      const pos = geo.attributes.position as THREE.BufferAttribute;
      geo.setAttribute('uv', new THREE.BufferAttribute(boxUV(pos.array as Float32Array, tile), 2));
      return geo;
    });
    const merged = mergeGeometries(parts);
    for (const p of parts) p.dispose();
    return merged;
  };
  const soilGeo = boxesGeo(soilBoxes, PBR_TILES.soil);
  if (soilGeo) {
    const mesh = new THREE.Mesh(soilGeo, pbrMaterial({ ...lib, soil: lib.soil }, 'soil', { color: SOIL, roughness: 0.96, gain: 1.1, normal: 1.2 }));
    mesh.name = 'flower-beds-soil';
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const kerbGeo = boxesGeo(kerbBoxes, PBR_TILES.brick);
  if (kerbGeo) {
    const mesh = new THREE.Mesh(kerbGeo, pbrMaterial(pbr.brick ? pbr : { ...lib, brick: brick }, 'brick', { color: KERB, roughness: 0.9, gain: 1.1 }));
    mesh.name = 'flower-beds-kerb';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // ---- Clipped box balls in the soil pocket between the corner block and the bed. ----
  const balls: { x: number; z: number; r: number }[] = [
    { x: 22.55, z: AZ0 - 0.65, r: 0.46 },
    { x: 24.1, z: AZ0 - 0.78, r: 0.36 },
    { x: 25.65, z: AZ0 - 0.62, r: 0.42 },
  ];
  const ballParts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (const b of balls) {
        const src = new THREE.SphereGeometry(b.r, 20, 14);
        const geo = src.index ? src.toNonIndexed() : src;
        const pos = geo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const px = pos.getX(i);
          const py = pos.getY(i);
          const pz = pos.getZ(i);
          const n = Math.sin(px * 9.2 + py * 7.1) * Math.cos(pz * 8.4 - py * 5.3) + 0.5 * Math.sin(px * 17 + pz * 15 + py * 13);
          const k = 1 + 0.05 * n;
          pos.setXYZ(i, px * k, py * 0.86 * k, pz * k);
        }
        geo.setAttribute('uv', new THREE.BufferAttribute(boxUV(pos.array as Float32Array, 1.15), 2));
        geo.translate(sx * b.x, b.r * 0.86 + 0.08, sz * b.z);
        ballParts.push(geo);
      }
    }
  }
  const ballGeo = mergeGeometries(ballParts);
  for (const p of ballParts) p.dispose();
  if (ballGeo && leafMap) {
    const mat = new THREE.MeshStandardMaterial({ map: leafMap, normalMap: leafNormal, roughness: 0.92, metalness: 0 });
    if (leafNormal) mat.normalScale.set(1.05, 1.05);
    const mesh = new THREE.Mesh(ballGeo, mat);
    mesh.name = 'flower-beds-balls';
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // ---- Real 3D flowers: spots along the soil strips, species in patches of one colour like a bedding border. ----
  type Spot = { x: number; z: number; y: number; kind: number; s: number; yaw: number };
  const spots: Spot[] = [];
  const kindAt = (x: number, z: number): number => {
    const band = Math.floor((Math.abs(x) * 0.8 + Math.abs(z) * 0.55) / 1.7);
    return (band + (rnd() < 0.08 ? 1 : 0)) % 3;
  };
  const put = (x: number, y: number, z: number, big = 1): void => {
    const s = (0.34 + rnd() * 0.16) * big;
    spots.push({ x, y, z, kind: kindAt(x, z), s, yaw: rnd() * Math.PI * 2 });
  };
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let x = AX0 + 0.18; x < BX1 - BW - 0.1; x += 0.34) {
        for (const dz of [0.27, 0.6]) put(sx * (x + (rnd() - 0.5) * 0.2), BH, sz * (AZ0 + dz + (rnd() - 0.5) * 0.12), 1.06);
      }
      for (let z = BZ0 + 0.18; z < AZ0 - 0.05; z += 0.34) {
        for (const dx of [0.27, 0.6]) put(sx * (BX1 - BW + dx + (rnd() - 0.5) * 0.12), BH, sz * (z + (rnd() - 0.5) * 0.2), 1.06);
      }
      for (const dx of [0.22, 0.64]) for (const dz of [0.22, 0.64]) put(sx * (BX1 - BW + dx), BH, sz * (AZ0 + dz));
      // pocket around the box balls (skip the balls themselves)
      for (let i = 0; i < 14; i++) {
        const x = 21.7 + rnd() * 4.8;
        const z = AZ0 - 1.25 + rnd() * 1.1;
        if (balls.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + 0.1)) continue;
        put(sx * x, 0.07, sz * z);
      }
    }
  }
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const P = new THREE.Vector3();
  const S = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  const C = new THREE.Color();
  species.forEach((sp, si) => {
    if (!sp) return;
    const mine = spots.filter((s) => s.kind === si);
    sp.parts.forEach((part, pi) => {
      const list = mine.filter((_, i) => i % sp.parts.length === pi);
      if (list.length === 0) return;
      const im = new THREE.InstancedMesh(part.geo, part.mat, list.length);
      list.forEach((s, i) => {
        Q.setFromAxisAngle(Y, s.yaw);
        M.compose(P.set(s.x, s.y, s.z), Q, S.set(s.s * 1.12, s.s, s.s * 1.12));
        im.setMatrixAt(i, M);
        const t = 1.02 + 0.22 * ((i * 7 + pi * 3) % 7) / 7;
        im.setColorAt(i, C.setRGB(t, t, t));
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = false;
      im.receiveShadow = true;
      im.name = `flowers-${si}-${pi}`;
      im.computeBoundingSphere();
      group.add(im);
    });
  });
  court.add(group);
}

/** Number of flower plants placed (for tests). */
export const FLOWER_SPECIES = FLOWER_FILES.length;

// Circolo garden trees: real CC0 photo-scans from Poly Haven (https://polyhaven.com), simplified with gltfpack,
// textures turned into WebP by tools/glb-webp.py (see assets/CREDITS.md):
//   olive-tree.glb = Island Tree 02 (olive tree)               -> OLIVE_SPOTS (14): low, wide, silvery crowns
//   tree-01.glb    = Island Tree 01 (Mediterranean broadleaf)  -> GARDEN_TREES kind 'b'
//   tree-03.glb    = Island Tree 03 (old olive, wide crown)    -> GARDEN_TREES kind 'c'
// 29/12: these replace the old painted canvas-card cypresses and fan palms (owner asked for real GLB trees).
// One InstancedMesh per part (wood / leaves), no shadows.
import * as THREE from 'three';
import { bakedGeometry, gltfLoader } from './gltf.ts';
import { registerTreeSet } from './treeQuality.ts';
import { WIND } from '../config.ts';
import { applyWind, woodProfile } from './windVegetation.ts';
import type { WindProfile } from './windShader.ts';

export type OliveSpot = { kind?: 'b' | 'c'; x: number; z: number; h: number; yaw: number };

/** Olive trees in the garden outside the club bowl walls (x +29.55 / -26.15, z +-19.85), inside the terrace (r 64). */
export const OLIVE_SPOTS: OliveSpot[] = [
  // Behind the far stand, both sides of the gap (the trees and sea stay in the middle).
  { x: 33.4, z: 21.0, h: 6.4, yaw: 0.6 }, { x: 36.6, z: -19.8, h: 5.8, yaw: 2.3 },
  { x: 42.6, z: 15.4, h: 7.0, yaw: 4.1 }, { x: 43.2, z: -16.4, h: 6.2, yaw: 1.2 },
  // Left long side (+z), between the pines.
  { x: 27.6, z: 22.4, h: 5.9, yaw: 3.2 }, { x: 13.0, z: 24.0, h: 6.5, yaw: 5.0 },
  { x: -2.0, z: 24.6, h: 5.7, yaw: 0.9 }, { x: -16.0, z: 24.2, h: 6.3, yaw: 2.7 },
  // Right long side (-z).
  { x: 28.0, z: -22.8, h: 6.1, yaw: 1.8 }, { x: 11.6, z: -24.0, h: 5.8, yaw: 3.9 },
  { x: -3.0, z: -24.4, h: 6.4, yaw: 0.3 }, { x: -17.2, z: -24.0, h: 5.7, yaw: 4.6 },
  // Near corners, beside the low near stand (outside the Lontana / TV sight corridor |z| < 7).
  { x: -31.6, z: 13.6, h: 5.9, yaw: 2.1 }, { x: -32.0, z: -13.4, h: 6.1, yaw: 5.4 },
];

/**
 * Broadleaf / old-olive trees of the Circolo garden (kind 'b' = tree-01.glb, kind 'c' = tree-03.glb): they take
 * the places where the painted cypresses and fan palms used to stand, same belt round the bowl, outside the walls
 * and inside the green terrace (r 64), never in the near sight corridor |z| < 7.
 */
export const GARDEN_TREES: OliveSpot[] = [
  // Behind the far stand, beside the gap.
  { kind: 'b', x: 31.6, z: 8.2, h: 10.6, yaw: 0.4 }, { kind: 'c', x: 33.4, z: 12.2, h: 9.4, yaw: 1.7 },
  { kind: 'b', x: 31.4, z: 16.2, h: 10.2, yaw: 3.0 }, { kind: 'c', x: 36.8, z: 9.6, h: 11.2, yaw: 4.4 },
  { kind: 'b', x: 31.8, z: -8.4, h: 10.8, yaw: 5.1 }, { kind: 'c', x: 33.8, z: -12.0, h: 9.6, yaw: 0.9 },
  { kind: 'b', x: 31.5, z: -16.4, h: 10.0, yaw: 2.2 }, { kind: 'c', x: 37.0, z: -9.4, h: 11.0, yaw: 3.6 },
  // Left long side (+z).
  { kind: 'b', x: 25.0, z: 21.6, h: 9.8, yaw: 1.1 }, { kind: 'c', x: 19.6, z: 22.0, h: 10.2, yaw: 4.8 },
  { kind: 'b', x: -7.0, z: 21.8, h: 9.6, yaw: 2.6 }, { kind: 'c', x: -17.0, z: 22.2, h: 10.4, yaw: 0.2 },
  { kind: 'b', x: -22.6, z: 21.8, h: 9.2, yaw: 3.3 },
  // Right long side (-z).
  { kind: 'c', x: 25.5, z: -21.8, h: 9.9, yaw: 5.3 }, { kind: 'b', x: 20.0, z: -22.1, h: 9.4, yaw: 1.9 },
  { kind: 'c', x: -7.8, z: -21.9, h: 10.1, yaw: 0.6 }, { kind: 'b', x: -16.8, z: -22.2, h: 9.4, yaw: 4.0 },
  // Near corners.
  { kind: 'b', x: -28.4, z: 8.4, h: 9.6, yaw: 2.9 }, { kind: 'c', x: -29.0, z: -7.6, h: 10.2, yaw: 1.4 },
  { kind: 'b', x: -28.8, z: 17.6, h: 9.4, yaw: 0.8 },
  // Second ring: the old palm places, wider trees further out.
  { kind: 'c', x: 32.2, z: 6.9, h: 8.6, yaw: 3.7 }, { kind: 'b', x: 32.4, z: -7.2, h: 8.2, yaw: 5.6 },
  { kind: 'c', x: 36.6, z: 15.8, h: 9.2, yaw: 2.0 }, { kind: 'b', x: 36.0, z: -17.2, h: 8.8, yaw: 0.3 },
  { kind: 'c', x: 26.4, z: 22.2, h: 8.0, yaw: 4.9 }, { kind: 'b', x: 1.6, z: 24.0, h: 8.4, yaw: 1.5 },
  { kind: 'c', x: 24.6, z: -22.8, h: 8.2, yaw: 3.1 }, { kind: 'b', x: -6.0, z: -24.0, h: 7.8, yaw: 5.8 },
  { kind: 'c', x: -24.8, z: 22.8, h: 8.0, yaw: 2.4 }, { kind: 'b', x: -25.6, z: -22.6, h: 8.2, yaw: 0.7 },
];

type Part = { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; leaves: boolean };

/** How much the foliage geometry is widened around the trunk (1 = unchanged). */
const LEAF_WIDEN = 1.16;

/** Load a tree GLB (`models/nature/<file>`), bake its transforms and normalise it to a 1 m tall tree on the origin. */
async function loadTree(base: string, file: string): Promise<Part[] | null> {
  const gltf = await gltfLoader().loadAsync(`${base}models/nature/${file}`).catch(() => null);
  if (!gltf) return null;
  gltf.scene.updateMatrixWorld(true);
  const raw: { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }[] = [];
  gltf.scene.traverse((n) => {
    const m = n as THREE.Mesh;
    if (!m.isMesh) return;
    raw.push({ geo: bakedGeometry(m.geometry, m.matrixWorld), mat: m.material as THREE.MeshStandardMaterial });
  });
  if (raw.length === 0) return null;
  const box = new THREE.Box3();
  for (const r of raw) {
    r.geo.computeBoundingBox();
    box.union(r.geo.boundingBox!);
  }
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const height = Math.max(0.01, size.y);
  return raw.map((r) => {
    r.geo.translate(-centre.x, -box.min.y, -centre.z);
    r.geo.scale(1 / height, 1 / height, 1 / height);
    const leaves = (r.mat.name ?? '').toLowerCase().includes('leaves');
    // 29/12: come per gli abeti, foglie solo un poco più larghe in orizzontale (+16%): chioma più piena da lontano,
    // stessi triangoli, tronco e rami fermi.
    if (leaves) r.geo.scale(LEAF_WIDEN, 1, LEAF_WIDEN);
    const mat = r.mat.clone();
    mat.metalness = 0;
    mat.roughness = leaves ? 0.82 : 0.93;
    if (leaves) {
      mat.transparent = false; // the photo leaves are opaque cards: no sorting, depth written
      mat.alphaTest = 0.35;
      mat.depthWrite = true;
      mat.side = THREE.DoubleSide;
    } else {
      mat.side = THREE.FrontSide;
    }
    if (mat.map) mat.map.anisotropy = 4;
    return { geo: r.geo, mat, leaves };
  });
}

/** One InstancedMesh per part of `parts`, placed on `spots`. V1: the part bends with the shared wind. */
function instance(group: THREE.Group, parts: Part[], spots: OliveSpot[], prefix: string, spread: number, profile: WindProfile): void {
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const Y = new THREE.Vector3(0, 1, 0);
  const P = new THREE.Vector3();
  const S = new THREE.Vector3();
  const C = new THREE.Color();
  for (const [k, part] of parts.entries()) {
    applyWind(part.mat, part.leaves ? profile : woodProfile(profile));
    const im = new THREE.InstancedMesh(part.geo, part.mat, spots.length);
    spots.forEach((s, i) => {
      Q.setFromAxisAngle(Y, s.yaw);
      const w = s.h * spread * (1.05 + 0.12 * ((i * 7 + k) % 5) / 5); // crown spread varies a little tree by tree
      M.compose(P.set(s.x, -0.1, s.z), Q, S.set(w, s.h, w));
      im.setMatrixAt(i, M);
      const t = 0.9 + 0.14 * ((i * 3 + k) % 7) / 7;
      im.setColorAt(i, C.setRGB(t * 0.98, t, t * 0.94));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = false;
    im.receiveShadow = true;
    im.name = `${prefix}-${part.leaves ? 'leaves' : 'wood'}-${k}`;
    im.computeBoundingSphere();
    if (im.boundingSphere) im.boundingSphere.radius += 1; // V1: room for the wind bend
    group.add(im);
  }
}

/** File names of the two tree sets: full (chiome piene, alta/ultra) and light (media/bassa, fps come prima). */
const TREES_FULL = ['olive-tree.glb', 'tree-01.glb', 'tree-03.glb'] as const;
const TREES_LIGHT = ['olive-tree-lo.glb', 'tree-01-lo.glb', 'tree-03-lo.glb'] as const;

/** One tree set into `group`: olives, garden broadleaves ('b') and old olives ('c'). */
async function buildGarden(base: string, files: readonly [string, string, string], group: THREE.Group): Promise<void> {
  const [olive, b, c] = await Promise.all([loadTree(base, files[0]), loadTree(base, files[1]), loadTree(base, files[2])]);
  if (olive) instance(group, olive, OLIVE_SPOTS, 'olive', 1.05, WIND.profiles.olive);
  const gb = GARDEN_TREES.filter((s) => (s.kind ?? 'b') === 'b');
  const gc = GARDEN_TREES.filter((s) => s.kind === 'c');
  if (b) instance(group, b, gb, 'tree01', 0.95, WIND.profiles.broadleaf);
  if (c) instance(group, c, gc, 'tree03', 1.0, WIND.profiles.olive);
}

/** Add the olives and the garden trees of the Circolo dei Pini to `court`: full and light set, picked by tier. */
export async function addOlives(court: THREE.Group, base: string): Promise<void> {
  const group = new THREE.Group();
  group.name = 'club-olives';
  const full = new THREE.Group();
  full.name = 'club-olives-full';
  const light = new THREE.Group();
  light.name = 'club-olives-light';
  group.add(full, light);
  await Promise.all([buildGarden(base, TREES_FULL, full), buildGarden(base, TREES_LIGHT, light)]);
  registerTreeSet({ full, light });
  court.add(group);
}

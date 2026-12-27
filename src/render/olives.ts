// Mediterranean olive trees of the Circolo dei Pini (Tappa 5): a real CC0 model from Poly Haven
// ("Island Tree 02", https://polyhaven.com/a/island_tree_02), simplified with gltfpack, textures turned into WebP
// by tools/glb-webp.py (public/models/nature/olive-tree.glb, about 21k triangles, see assets/CREDITS.md). They
// stand in the garden outside the green club bowl among the pines, cypresses, palms and oleanders: low, wide,
// silvery-green crowns like the maquis of the owner's photo 02. One InstancedMesh per part, no shadows.
import * as THREE from 'three';
import { bakedGeometry, gltfLoader } from './gltf.ts';

export type OliveSpot = { x: number; z: number; h: number; yaw: number };

/** Olive trees in the garden outside the club bowl walls (x +29.55 / -26.15, z +-19.85), inside the terrace (r 64). */
export const OLIVE_SPOTS: OliveSpot[] = [
  // Behind the far stand, both sides of the gap (the cypresses, palms and sea stay in the middle).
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

type Part = { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; leaves: boolean };

/** Load olive-tree.glb, bake its transforms and normalise it to a 1 m tall tree standing on the origin. */
async function loadOlive(base: string): Promise<Part[] | null> {
  const gltf = await gltfLoader()
    .loadAsync(`${base}models/nature/olive-tree.glb`)
    .catch(() => null);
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

/** Add the olive trees of the Circolo dei Pini to `court`: one InstancedMesh per tree part. */
export async function addOlives(court: THREE.Group, base: string): Promise<void> {
  const parts = await loadOlive(base);
  if (!parts) return;
  const group = new THREE.Group();
  group.name = 'club-olives';
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const Y = new THREE.Vector3(0, 1, 0);
  const P = new THREE.Vector3();
  const S = new THREE.Vector3();
  const C = new THREE.Color();
  const n = OLIVE_SPOTS.length;
  for (const [k, part] of parts.entries()) {
    const im = new THREE.InstancedMesh(part.geo, part.mat, n);
    OLIVE_SPOTS.forEach((s, i) => {
      Q.setFromAxisAngle(Y, s.yaw);
      const w = s.h * (1.05 + 0.12 * ((i * 7 + k) % 5) / 5); // crown spread varies a little tree by tree
      M.compose(P.set(s.x, -0.1, s.z), Q, S.set(w, s.h, w));
      im.setMatrixAt(i, M);
      const t = 0.9 + 0.14 * ((i * 3 + k) % 7) / 7;
      im.setColorAt(i, C.setRGB(t * 0.98, t, t * 0.94));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = false;
    im.receiveShadow = true;
    im.name = `olive-${part.leaves ? 'leaves' : 'wood'}-${k}`;
    im.computeBoundingSphere();
    group.add(im);
  }
  court.add(group);
}

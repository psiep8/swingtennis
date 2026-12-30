// Real conifers of the Circolo dei Pini (Tappa 6, 29/12): the photo-scanned Poly Haven "Fir Tree 01" (CC0, three
// tree variants a/b/c), simplified with gltfpack to 102k / 57k / 48k triangles and 1024 px WebP textures
// (public/models/nature/fir-tree-a.glb / fir-tree-b.glb / fir-tree-c.glb, see assets/CREDITS.md). They replace
// the old EZ-Tree conifers (owner's review: fake-looking trees, he wants real scanned GLB trees). They stand
// outside the green club bowl (clubBowl.ts): a tall belt behind the far stand, and rows along both long sides and
// the near corners. Only the pines of the +z long side, the side the afternoon sun shines from, cast shadows on
// the clay; the others are scenery. Casters and far pines use separate InstancedMeshes so the shadow pass does
// not draw all 23 trees.
// 29/12 sera: each variant has a light GLB (`fir-tree-*-lo.glb`, media/bassa) and the full one (alta/ultra);
// treeQuality.ts shows one set or the other (media fps were back down to ~40 with the full trees only).
import * as THREE from 'three';
import { bakedGeometry, gltfLoader } from './gltf.ts';
import { registerTreeSet } from './treeQuality.ts';
import { WIND } from '../config.ts';
import { applyWind, windDepthMaterial, woodProfile } from './windVegetation.ts';

type Spot = { kind: 'a' | 'b' | 'c'; x: number; z: number; h: number; yaw: number; shadow?: boolean };

/** Pines outside the club bowl (metres from the centre): behind the far stand, both sides, near corners. */
export const PINE_SPOTS: Spot[] = [
  // Far end: tall belt behind the far stand, with a gap in the middle for the sea and sky.
  { kind: 'a', x: 32.9, z: 10.4, h: 15.8, yaw: 0.4 },
  { kind: 'b', x: 33.3, z: -11.0, h: 16.4, yaw: 2.1 },
  { kind: 'b', x: 38.6, z: 12.6, h: 17.2, yaw: 1.2 },
  { kind: 'a', x: 39.2, z: -12.4, h: 17.6, yaw: 3.9 },
  { kind: 'a', x: 40.8, z: 7.4, h: 17.0, yaw: 5.0 },
  { kind: 'c', x: 41.0, z: -7.6, h: 16.8, yaw: 0.9 },
  { kind: 'a', x: 37.4, z: 15.2, h: 17.4, yaw: 1.9 }, // Tappa 5: fuller belt, like the pines of photo 02
  { kind: 'a', x: 37.8, z: -15.4, h: 17.0, yaw: 4.4 },
  // Left long side (+z): just behind the back wall; the four of them cast shadows across the clay.
  { kind: 'b', x: 15.2, z: 22.4, h: 14.8, yaw: 0.9, shadow: true },
  { kind: 'a', x: 6.4, z: 23.2, h: 15.4, yaw: 2.8, shadow: true },
  { kind: 'b', x: -2.6, z: 22.6, h: 14.6, yaw: 4.1, shadow: true },
  { kind: 'a', x: -11.0, z: 23.4, h: 15.8, yaw: 1.7, shadow: true },
  { kind: 'c', x: -20.0, z: 24.2, h: 15.0, yaw: 5.6 },
  { kind: 'b', x: 22.4, z: 23.0, h: 15.8, yaw: 1.4 }, // taller near the far corner, crown over the wall
  // Right long side (-z).
  { kind: 'a', x: 14.0, z: -23.4, h: 15.4, yaw: 3.3 },
  { kind: 'b', x: 5.2, z: -22.8, h: 14.8, yaw: 0.2 },
  { kind: 'a', x: -3.4, z: -23.6, h: 15.6, yaw: 1.1 },
  { kind: 'c', x: -12.2, z: -22.8, h: 14.6, yaw: 2.6 },
  { kind: 'a', x: -21.2, z: -23.6, h: 16.0, yaw: 4.8 },
  { kind: 'b', x: 22.0, z: -23.2, h: 15.4, yaw: 2.2 },
  // Near corners, beside the main camera and outside the lower near stand.
  { kind: 'b', x: -27.4, z: 14.4, h: 13.4, yaw: 2.0 },
  { kind: 'a', x: -28.2, z: -14.8, h: 14.2, yaw: 0.7 },
];

type Part = { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; leaf: boolean };

/** How much the foliage geometry is widened around the trunk (1 = unchanged). */
const LEAF_WIDEN = 1.16;

/** Load one tree GLB, bake its node transforms and normalise it to a 1 m tall tree standing on the origin. */
async function loadTree(base: string, file: string): Promise<{ parts: Part[]; height: number; dispose(): void } | null> {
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
  if (raw.length === 0) return null;
  const box = new THREE.Box3();
  for (const r of raw) {
    r.geo.computeBoundingBox();
    box.union(r.geo.boundingBox!);
  }
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const height = Math.max(0.01, size.y);
  const parts: Part[] = raw.map((r) => {
    r.geo.translate(-centre.x, -box.min.y, -centre.z);
    r.geo.scale(1 / height, 1 / height, 1 / height);
    const isLeaf = /twig|leaves/i.test(r.mat.name); // Poly Haven fir: the foliage is the 'twig' material
    // 29/12: la chioma decimata resta un po' rada da lontano: allargo solo le foglie del 16% in orizzontale
    // (il tronco non si muove), così i rami si sovrappongono un poco e la chioma appare più piena senza altri triangoli.
    if (isLeaf) r.geo.scale(LEAF_WIDEN, 1, LEAF_WIDEN);
    const mat = r.mat.clone();
    mat.metalness = 0;
    mat.roughness = isLeaf ? 0.82 : 0.92;
    if (isLeaf) {
      mat.transparent = false;
      mat.alphaTest = 0.38; // crisp leaf cards, depth written, no sorting
      mat.depthWrite = true;
      mat.side = THREE.DoubleSide;
    } else {
      mat.side = THREE.FrontSide;
    }
    if (mat.map) mat.map.anisotropy = 4;
    // V1: the whole pine bends with the shared wind; only the foliage flutters.
    applyWind(mat, isLeaf ? WIND.profiles.pine : woodProfile(WIND.profiles.pine));
    return { geo: r.geo, mat, leaf: isLeaf };
  });
  return {
    parts,
    height,
    dispose() {
      for (const p of parts) {
        p.geo.dispose();
        p.mat.dispose();
      }
    },
  };
}

/** File names of the two tree sets: full (chiome piene, alta/ultra) and light (media/bassa, fps come prima). */
const PINES_FULL = ['fir-tree-a.glb', 'fir-tree-b.glb', 'fir-tree-c.glb'] as const;
const PINES_LIGHT = ['fir-tree-a-lo.glb', 'fir-tree-b-lo.glb', 'fir-tree-c-lo.glb'] as const;

/** One tree set (variants a/b/c) into `group`: one InstancedMesh per tree part and shadow group. */
async function buildPines(base: string, files: readonly [string, string, string], group: THREE.Group): Promise<void> {
  const [a, b, c] = await Promise.all([loadTree(base, files[0]), loadTree(base, files[1]), loadTree(base, files[2])]);
  const C = new THREE.Color();
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const Y = new THREE.Vector3(0, 1, 0);
  const P = new THREE.Vector3();
  const S = new THREE.Vector3();
  for (const kind of ['a', 'b', 'c'] as const) {
    const tree = kind === 'a' ? a : kind === 'b' ? b : c;
    if (!tree) continue;
    const ofKind = PINE_SPOTS.filter((s) => s.kind === kind);
    // Two groups: near pines that cast a shadow on the clay, and far pines that are only scenery.
    for (const cast of [true, false]) {
      const spots = ofKind.map((s, i) => ({ s, i })).filter(({ s }) => (s.shadow === true) === cast);
      if (spots.length === 0) continue;
      for (const part of tree.parts) {
        const isLeaf = part.leaf;
        const prof = isLeaf ? WIND.profiles.pine : woodProfile(WIND.profiles.pine);
        const im = new THREE.InstancedMesh(part.geo, part.mat, spots.length);
        spots.forEach(({ s, i: n }, i) => {
          Q.setFromAxisAngle(Y, s.yaw);
          const w = s.h * (0.9 + 0.22 * ((n * 37) % 7) / 7); // crown spread varies a little tree by tree
          M.compose(P.set(s.x, 0, s.z), Q, S.set(w, s.h, w));
          im.setMatrixAt(i, M);
          // Slight tone differences so no two crowns are the same green; the bark stays near its photo colour.
          const t = 0.86 + 0.18 * (((n * 53) % 11) / 11);
          if (isLeaf) im.setColorAt(i, C.setRGB(t * (0.94 + 0.08 * (((n * 29) % 5) / 5)), t, t * 0.9));
          else im.setColorAt(i, C.setRGB(t, t, t));
        });
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.castShadow = cast;
        im.receiveShadow = true;
        if (cast) im.customDepthMaterial = windDepthMaterial(part.mat, prof); // V1: the shadow bends with the tree
        im.name = `pine-${kind}-${isLeaf ? 'leaves' : 'branches'}-${cast ? 'cast' : 'far'}`;
        im.computeBoundingSphere();
        if (im.boundingSphere) im.boundingSphere.radius += 0.8; // V1: room for the wind bend at the screen edge
        group.add(im);
      }
    }
  }
}

/** Add the pines of the Circolo dei Pini to `court`: the full and the light set; setTreeDetail picks one by tier. */
export async function addPines(court: THREE.Group, base: string): Promise<void> {
  const group = new THREE.Group();
  group.name = 'club-pines';
  const full = new THREE.Group();
  full.name = 'club-pines-full';
  const light = new THREE.Group();
  light.name = 'club-pines-light';
  group.add(full, light);
  await Promise.all([buildPines(base, PINES_FULL, full), buildPines(base, PINES_LIGHT, light)]);
  registerTreeSet({ full, light });
  court.add(group);
}

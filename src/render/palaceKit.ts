// Shared kit of the Palazzetto notturno (indoor, Tappa 13): photo material library, merged buckets with UVs
// in metres (boxUV) and the photo materials of the hall shell, the 3D suites, the ceiling lamps and the tunnel.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxUV, loadPbrKinds, pbrMaterial, PBR_TILES, PALACE_KINDS, type PbrKind, type PbrLibrary } from './pbr.ts';

/** Dimensions reported by the bowl builder (stands.ts) for the hall shell. */
export type PalaceInfo = { outerOff: number; wallTop: number; outer: { x: number; z: number } };
// Hanging cube screen: smaller and higher than before (owner's review 28/12: the old 4.4 m cube with its 14 m
// halo ring was invasive over the court). Half side 1.55 m, bottom at 6.85 m.
export const CUBE = { x: 1.0, y: 8.4, z: 0, h: 1.55 };
export const RING = { x: 1.0, y: 8.05, z: 0, rx: 4.6, rz: 3.3, h: 0.42 }; // LED halo ring around the cube
export const TUN = { mouth: -19.6, back: -27.6, hw: 2.2, h: 2.3 }; // low players' tunnel behind the open end

/** Existing shell sets (pbr of the bowl) plus the four indoor sets, loaded once per base path. */
export async function loadPalaceLib(base: string, pbr: PbrLibrary): Promise<PbrLibrary> {
  return { ...pbr, ...(await loadPbrKinds(base, PALACE_KINDS)) };
}

export type ArenaBucket =
  | 'concrete' | 'roofdeck' | 'steel' | 'darksteel' | 'fabric' | 'wood'
  | 'carpet' | 'guestA' | 'guestB' | 'skin' | 'glass' | 'lamp' | 'lit' | 'led';

const TILES: Record<ArenaBucket, number> = {
  concrete: PBR_TILES.concrete, roofdeck: PBR_TILES.roofdeck, steel: PBR_TILES.steel, darksteel: PBR_TILES.steel,
  fabric: PBR_TILES.fabric, wood: PBR_TILES.planks, carpet: PBR_TILES.fabric, guestA: PBR_TILES.fabric,
  guestB: PBR_TILES.fabric, skin: 1, glass: 1, lamp: 1, lit: 1, led: 1,
};

/** Diffuse-only photo material (Lambert): no grazing reflection of the night HDRI's bright lower hemisphere. */
function photoMatte(lib: PbrLibrary, kind: PbrKind, color: number, gain: number): THREE.Material {
  const set = lib[kind];
  const c = new THREE.Color(color).multiplyScalar(gain);
  if (!set) return new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.8, side: THREE.DoubleSide });
  return new THREE.MeshLambertMaterial({ color: c, map: set.map, normalMap: set.normalMap, side: THREE.DoubleSide });
}

/** One photo material per bucket; offline (no textures) every material falls back to the flat colour. */
export function arenaMaterials(lib: PbrLibrary): Record<ArenaBucket, THREE.Material> {
  const mats: Record<ArenaBucket, THREE.Material> = {
    // Hall walls, trusses and dark steel frames: photo materials with diffuse-only shading. A standard/PBR material
    // reflected the bright lower hemisphere of the night HDRI at grazing angles: white glare on walls and white
    // neon bars on thin truss members. Lambert keeps the photo relief and the soft hall shading without the glare.
    concrete: photoMatte(lib, 'concrete', 0x3d444e, 1.18),
    // Roof deck: unlit photo (dark tint): a dark arena ceiling needs no image-based light at all.
    roofdeck: new THREE.MeshBasicMaterial({ color: lib.roofdeck ? 0x7a8699 : 0x1d2530, map: lib.roofdeck?.map ?? null, side: THREE.DoubleSide }),
    steel: photoMatte(lib, 'steel', 0x9aa8bc, 1.15),
    darksteel: photoMatte(lib, 'steel', 0x3a4350, 1.25),
    fabric: pbrMaterial(lib, 'fabric', { color: 0x34425e, roughness: 0.95, gain: 1.1, side: THREE.DoubleSide }),
    wood: pbrMaterial(lib, 'planks', { color: 0x8a5630, roughness: 0.75, gain: 1.15 }),
    carpet: pbrMaterial(lib, 'fabric', { color: 0x5c3038, roughness: 0.98, gain: 0.9 }),
    guestA: pbrMaterial(lib, 'fabric', { color: 0x2b3550, roughness: 0.95, gain: 0.9 }),
    guestB: pbrMaterial(lib, 'fabric', { color: 0x5a2a33, roughness: 0.95, gain: 0.85 }),
    skin: new THREE.MeshStandardMaterial({ color: 0xb98a6c, roughness: 0.78 }),
    // Tempered glass in front of the suites and on the near curtain wall (one transparent mesh).
    glass: new THREE.MeshStandardMaterial({ color: 0xbfd6ea, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.2 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0x5a4a32, emissive: 0xffd08a, emissiveIntensity: 3.0, roughness: 0.45 }),
    lit: new THREE.MeshStandardMaterial({ color: 0x4a3624, emissive: 0xffb866, emissiveIntensity: 1.6, roughness: 0.5 }),
    led: new THREE.MeshStandardMaterial({ color: 0x1c3a4a, emissive: 0x6fd8ff, emissiveIntensity: 1.8, roughness: 0.4 }),
  };
  // Note: three r188 overrides a standard material's envMapIntensity with scene.environmentIntensity (0.55) when
  // the material has no own envMap, so these values are kept for clarity/older paths; look tuning uses colour.
  for (const k of ['fabric', 'wood', 'carpet', 'guestA', 'guestB'] as const) {
    (mats[k] as THREE.MeshStandardMaterial).envMapIntensity = 1.5;
  }
  // Suite wood: the night HDRI is uneven (bright on one side, dark on the other), so the panelled back walls
  // carry a soft warm self-glow from the same plank photo, like the wall washers of a real hospitality box.
  const wood = mats.wood as THREE.MeshStandardMaterial;
  wood.emissive.setHex(0xffb070);
  wood.emissiveMap = wood.map ?? null;
  wood.emissiveIntensity = 0.42;
  return mats;
}

/** Flat triangle list (xyz triples) as a geometry with flat normals. */
export function ptsOf(pts: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.computeVertexNormals();
  return g;
}

/** Merged photo bucket builder: one mesh per bucket, UVs projected in metres (boxUV). */
export class ArenaGeo {
  private buckets: Partial<Record<ArenaBucket, THREE.BufferGeometry[]>> = {};

  put(b: ArenaBucket, geo: THREE.BufferGeometry): void {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const pos = g.attributes.position as THREE.BufferAttribute;
    g.setAttribute('uv', new THREE.BufferAttribute(boxUV(pos.array as ArrayLike<number>, TILES[b]), 2));
    (this.buckets[b] ??= []).push(g);
  }

  /** Flat triangle list (trusses, beams built with the bowl helpers). */
  pts(b: ArenaBucket, pts: number[]): void {
    if (pts.length > 0) this.put(b, ptsOf(pts));
  }

  /** Box, optionally tilted around x and then turned around y. */
  bx(b: ArenaBucket, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rx = 0): void {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    this.put(b, g);
  }

  /** Flat polygon (3 or 4 corners) facing `out`: winding is flipped when needed so the normal points outward. */
  face(b: ArenaBucket, p: [number, number, number][], out: [number, number, number]): void {
    const q = p.map((v) => [...v] as [number, number, number]);
    const e1 = new THREE.Vector3(...q[1]!).sub(new THREE.Vector3(...q[0]!));
    const e2 = new THREE.Vector3(...q[2]!).sub(new THREE.Vector3(...q[0]!));
    const n = e1.cross(e2);
    if (n.x * out[0] + n.y * out[1] + n.z * out[2] < 0) {
      if (q.length === 3) { const t = q[1]!; q[1] = q[2]!; q[2] = t; } else { const t = q[1]!; q[1] = q[3]!; q[3] = t; }
    }
    const tri = q.length === 3 ? [...q[0]!, ...q[1]!, ...q[2]!] : [...q[0]!, ...q[1]!, ...q[2]!, ...q[0]!, ...q[2]!, ...q[3]!];
    this.put(b, ptsOf(tri));
  }

  /** Merge every bucket into one mesh named `${prefix}-${bucket}` under `parent`. */
  build(parent: THREE.Group, mats: Record<ArenaBucket, THREE.Material>, prefix: string): void {
    for (const b of Object.keys(this.buckets) as ArenaBucket[]) {
      const list = this.buckets[b]!;
      const merged = mergeGeometries(list);
      for (const g of list) g.dispose();
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mats[b]);
      mesh.name = `${prefix}-${b}`;
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      if (mats[b].transparent) mesh.renderOrder = 2;
      parent.add(mesh);
    }
  }
}

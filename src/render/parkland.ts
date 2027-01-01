// Rolling English parkland round the Club del giardino (Tappa 11, revised 1/1/2027). One continuous terrain
// surrounds the club: flat fields out to PARK_R (the village and its lanes live there), then low rolling downs
// that rise gently to PARK_FAR and sink into the horizon haze. The old 45-95 m ridges filled the whole horizon
// behind the stands with a flat beige/black band at sunset and night; these downs stay only 4-16 m high, hidden
// behind the stands from the courts and soft in the haze from above. The fields are the photographed lawn texture
// (park-grass.webp) tinted per field like an English patchwork of pastures, meadows and a few golden stubble fields.
import * as THREE from 'three';

export const PARK_R = 380; // flat fields radius (m): the village and lanes are inside it
export const PARK_FAR = 560; // radius of the low downs crest (m)
export const PARK_SIZE = 1900; // terrain plane side (m)

/** Terrain height (m) at world (x, z): flat fields, then gentle rolling downs all round. Pure numbers. */
export function parkHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (r <= PARK_R) return -0.15;
  const a = Math.atan2(z, x);
  // Low rolling downs by azimuth: 4..16 m at the crest, far below the venue eye lines and the stands.
  const crest = 10 + 3.2 * Math.sin(3 * a + 0.6) + 1.8 * Math.sin(5 * a + 2.1) + 1.1 * Math.sin(8 * a - 0.8);
  const u = Math.min(1, (r - PARK_R) / (PARK_FAR - PARK_R));
  const t = u * u * (3 - 2 * u); // smoothstep: no crease where the flat fields end
  const swell = 1.6 * Math.sin(x * 0.011 + z * 0.006) * Math.sin(z * 0.012 - x * 0.005) * t;
  const rim = r > PARK_FAR ? Math.min(6, (r - PARK_FAR) * 0.012) : 0; // the far edge stays above the fields, never a wall
  return -0.15 + t * crest + swell + rim;
}

/** Linear RGB tints (multipliers over the dry lawn photo) of the field patchwork. */
const FIELDS: [number, number, number][] = [
  [0.28, 0.52, 0.24], // pasture
  [0.22, 0.56, 0.27], // lush green
  [0.44, 0.58, 0.26], // pale meadow
  [0.56, 0.54, 0.25], // olive meadow
  [0.9, 0.72, 0.34], // golden stubble
  [0.18, 0.44, 0.23], // deep green
];

function hash2(i: number, j: number): number {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Field tint at (x, z): a jittered grid of big fields, smoothly blended at the borders like real hedged fields. */
export function fieldTint(x: number, z: number, out: [number, number, number]): void {
  const cell = 64;
  const fx = x / cell;
  const fz = z / cell;
  const ix = Math.floor(fx);
  const iz = Math.floor(fz);
  const tx = fx - ix;
  const tz = fz - iz;
  const sx = tx * tx * (3 - 2 * tx);
  const sz = tz * tz * (3 - 2 * tz);
  const r = Math.hypot(x, z);
  const pick = (i: number, j: number): [number, number, number] => {
    const h = hash2(i * 1.7 + 0.3, j * 2.3 + 1.1);
    // rim of the patchwork fades to pasture green so the far downs read as one soft green ridge
    const near = Math.min(1, Math.max(0, 1 - (r - PARK_R) / 240));
    if (h > 0.8 && near > 0.45) return FIELDS[4]!;
    return FIELDS[Math.floor(h * 4.99) % FIELDS.length]!;
  };
  // right round the lawn (r < 300) every field is the same pasture tone as the outer lawn of nature.ts,
  // so the square lawn edge (260 m) never shows as a seam; the patchwork fades in between 285 and 350 m
  const blend = Math.min(1, Math.max(0, (r - 285) / 65));
  if (blend <= 0) {
    out[0] = 0.24;
    out[1] = 0.52;
    out[2] = 0.26;
    return;
  }
  const a = pick(ix, iz);
  const b = pick(ix + 1, iz);
  const c = pick(ix, iz + 1);
  const d = pick(ix + 1, iz + 1);
  const base: [number, number, number] = [0.24, 0.52, 0.26];
  for (let k = 0; k < 3; k++) {
    const top = a[k]! + (b[k]! - a[k]!) * sx;
    const bot = c[k]! + (d[k]! - c[k]!) * sx;
    out[k] = base[k]! + (top + (bot - top) * sz - base[k]!) * blend;
  }
}

/** Add the parkland terrain (one mesh, vertex-coloured fields + low downs) to the backdrop group. */
export async function addParkland(group: THREE.Group, base: string): Promise<void> {
  const seg = 120;
  const geo = new THREE.PlaneGeometry(PARK_SIZE, PARK_SIZE, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const tint: [number, number, number] = [0, 0, 0];
  const TILE = 15; // metres of one grass photo tile
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, parkHeight(x, z));
    fieldTint(x, z, tint);
    // the far downs blend toward a soft blue-green haze
    const far = Math.min(1, Math.hypot(x, z) / 620);
    col[i * 3] = tint[0] * (1 - 0.25 * far);
    col[i * 3 + 1] = tint[1] * (1 - 0.12 * far);
    col[i * 3 + 2] = tint[2] * (1 + 0.5 * far);
    uv.setXY(i, x / TILE, z / TILE);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const grass = await new THREE.TextureLoader().loadAsync(`${base}textures/park-grass.webp`).catch(() => null);
  if (grass) {
    grass.colorSpace = THREE.SRGBColorSpace;
    grass.wrapS = grass.wrapT = THREE.RepeatWrapping;
    grass.anisotropy = 4;
  }
  const mat = new THREE.MeshStandardMaterial({ map: grass, vertexColors: true, roughness: 1, metalness: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'parkland';
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  group.add(mesh);
}

// The sea of the Circolo dei Pini (Tappa 5, owner's photo 02): the club sits on a green terrace above the water.
// One PBR water disc from the coast to the horizon, fog-free: the haze is baked per vertex (deep teal at the
// coast, open blue in the middle, pale warm blue at the horizon), reflections come from the afternoon sky photo
// through the scene environment and a tileable procedural swell normal map gives the sun glitter. On the water:
// white sailing boats (hull, mast, mainsail and jib, ours) and far hazy headlands; round the terrace a low cliff
// skirt goes down to the sea. The land on the near side goes on to the mainland (backdrop.ts).
import * as THREE from 'three';

export const SEA = {
  level: -7, // water surface below the club terrace (m)
  inner: 60.5, // water starts a little under the cliff edge (m from the centre)
  coast: 64, // radius of the green terrace round the club (m)
  far: 860, // outer radius of the water (inside the camera far plane, 900 m)
  wave: 9, // metres of one swell texture tile
  sunAzimuth: 55, // world degrees of the afternoon sun (sky.ts key): the glitter runs that way
} as const;

export const SEA_COLORS = {
  near: 0x18628a, // deep teal at the coast
  mid: 0x2e8ab4, // open azure water
  horizon: 0xa9c6d6, // hazy water meeting the sky
  lawn: 0x5c6a3f, // Mediterranean maquis lawn on the terrace
  cliffTop: 0x55603c,
  cliffRock: 0x3d4234,
} as const;

export type SeaMood = 'day' | 'dusk' | 'night';

/** Mood tints (linear multipliers) for the unlit horizon bank, the islands and the water colour. */
const SEA_MOOD: Record<SeaMood, { horizon: [number, number, number]; island: number; water: [number, number, number]; boat: [number, number, number] }> = {
  day: { horizon: [1, 1, 1], island: 0x93a8b6, water: [1, 1, 1], boat: [1, 1, 1] },
  // Warm sunset haze on the water; the unlit bank turns peach-mauve so it does not glow cyan at dusk.
  dusk: { horizon: [0.72, 0.48, 0.38], island: 0x6f626e, water: [0.9, 0.76, 0.72], boat: [0.9, 0.78, 0.72] },
  // Night: the unlit bank and headlands become dark moonlit silhouettes, never a bright daytime band.
  night: { horizon: [0.018, 0.032, 0.072], island: 0x131e30, water: [0.24, 0.32, 0.46], boat: [0.32, 0.36, 0.46] },
};

/** Recolour the clay sea scenery for the chosen sky mood (day, warm dusk, dark night with pale water). */
export function setSeaMood(sea: THREE.Object3D, mood: SeaMood): void {
  const m = SEA_MOOD[mood];
  const horizon = sea.getObjectByName('sea-horizon') as THREE.Mesh | undefined;
  const hMat = horizon?.material as THREE.MeshBasicMaterial | undefined;
  if (hMat && hMat.isMeshBasicMaterial) hMat.color.setRGB(m.horizon[0], m.horizon[1], m.horizon[2]);
  const water = sea.getObjectByName('sea-water') as THREE.Mesh | undefined;
  const wMat = water?.material as THREE.MeshStandardMaterial | undefined;
  if (wMat) wMat.color.setRGB(m.water[0], m.water[1], m.water[2]);
  let islandDone = false;
  sea.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial | undefined;
    if (!mat) return;
    if (mesh.name === 'sea-island' && !islandDone && 'isMeshBasicMaterial' in mat) {
      mat.color.setHex(m.island);
      islandDone = true;
    }
    if (mesh.name === 'sea-boat' || mesh.parent?.name === 'sea-boat') {
      const base = mat.userData.seaDayColor as THREE.Color | undefined;
      if (!base) mat.userData.seaDayColor = mat.color.clone();
      const c = (mat.userData.seaDayColor as THREE.Color).clone();
      mat.color.copy(c).multiply(new THREE.Color(m.boat[0], m.boat[1], m.boat[2]));
    }
  });
}

export type BoatSpot = { x: number; z: number; yaw: number; s: number };
/** White sailing boats on the open sea: one large on the right like photo 02, two smaller far away. */
export const BOATS: BoatSpot[] = [
  { x: 158, z: 58, yaw: -0.55, s: 1.0 },
  { x: 236, z: -96, yaw: 0.4, s: 0.72 },
  { x: 124, z: -168, yaw: 1.1, s: 0.62 },
];

export type IslandSpot = { az: number; r: number; w: number; h: number; d: number };
/** Far hazy headlands on the horizon (azimuth from +x toward +z, degrees). */
export const ISLANDS: IslandSpot[] = [
  { az: 12, r: 760, w: 320, h: 15, d: 90 },
  { az: 58, r: 600, w: 240, h: 22, d: 80 },
  { az: -44, r: 560, w: 260, h: 21, d: 85 },
  { az: 138, r: 470, w: 210, h: 24, d: 70 },
  { az: -136, r: 490, w: 230, h: 23, d: 75 },
];

const D2R = Math.PI / 180;

/** Tileable swell normal map: long swell plus two crossing ripple trains (linear data, no sRGB). */
function waveNormal(): THREE.DataTexture {
  const S = 128;
  const h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      h[y * S + x] =
        0.5 * Math.sin(2 * Math.PI * (u * 2 + v * 1 + 0.05 * Math.sin(2 * Math.PI * v * 2))) +
        0.3 * Math.sin(2 * Math.PI * (u * 5 - v * 2 + 0.3)) +
        0.2 * Math.sin(2 * Math.PI * (u * 9 + v * 6 + 0.6));
    }
  }
  const at = (x: number, y: number): number => h[((y + S) % S) * S + ((x + S) % S)]!;
  const data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 3.2;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 3.2;
      const len = Math.hypot(dx, dy, 1);
      const o = (y * S + x) * 4;
      data[o] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      data[o + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      data[o + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      data[o + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// Flat water profile [radius, height above sea level]: from under the cliff to 600 m, PBR with the swell map.
const WATER: [number, number][] = [[SEA.inner, 0], [70, 0], [95, 0], [135, 0], [230, 0], [420, 0], [600, 0]];
// Far horizon bank: the last rings rise to +125 m at 860 m and are unlit (pure vertex colours, no lighting that
// turns the haze dark). Seen from the court the bank peeks above the far stand at about 7.5 degrees of elevation,
// like the bright sea horizon of photo 02, while the low sea stays at its real level below the cliff.
const BANK: [number, number][] = [[540, 0], [640, 14], [720, 42], [800, 86], [SEA.far, 125]];
const BANK_T: [number, number][] = [[540, 0x2e8ab4], [660, 0x6fa7c2], [760, 0xa9c6d6], [860, 0xc6d9e3]];

/** Water colour at a radius: teal near the coast, open blue, pale haze at the horizon. */
function seaColor(r: number, out: THREE.Color): THREE.Color {
  const cN = new THREE.Color(SEA_COLORS.near);
  const cM = new THREE.Color(SEA_COLORS.mid);
  const cH = new THREE.Color(SEA_COLORS.horizon);
  const t = Math.max(0, Math.min(1, Math.log(r / 70) / Math.log(640 / 70)));
  return t < 0.4 ? out.copy(cN).lerp(cM, t / 0.4) : out.copy(cM).lerp(cH, (t - 0.4) / 0.6);
}

/** Water geometry: a ring with the radial profile above, vertex-coloured by distance, UVs in metres. */
export function seaGeometry(profile: [number, number][] = WATER, hazy = false): THREE.BufferGeometry {
  const seg = 96;
  const pos: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color();
  for (const [r, up] of profile) {
    if (hazy) {
      const stops = BANK_T;
      let k = 0;
      while (k < stops.length - 2 && r > stops[k + 1]![0]) k++;
      const [r0, c0] = stops[k]!;
      const [r1, c1] = stops[k + 1]!;
      c.setHex(c0).lerp(new THREE.Color(c1), Math.max(0, Math.min(1, (r - r0) / Math.max(1, r1 - r0))));
    } else seaColor(r, c);
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      pos.push(x, SEA.level + up, z);
      col.push(c.r, c.g, c.b);
      uv.push(x / SEA.wave, z / SEA.wave);
    }
  }
  for (let k = 0; k < profile.length - 1; k++) {
    for (let i = 0; i < seg; i++) {
      const a = k * seg + i;
      const b = k * seg + ((i + 1) % seg);
      const d = a + seg;
      const e = b + seg;
      idx.push(a, b, d, b, e, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Low cliff skirt along the seaward arc of the terrace (azimuth -102..102 degrees), grass on top, rock below. */
function cliffGeometry(): THREE.BufferGeometry {
  const seg = 64;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const cT = new THREE.Color(SEA_COLORS.cliffTop);
  const cB = new THREE.Color(SEA_COLORS.cliffRock);
  const a0 = -102 * D2R;
  const a1 = 102 * D2R;
  for (let i = 0; i <= seg; i++) {
    const a = a0 + ((a1 - a0) * i) / seg;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pos.push(ca * (SEA.coast - 0.05), -0.12, sa * (SEA.coast - 0.05));
    col.push(cT.r, cT.g, cT.b);
    pos.push(ca * (SEA.coast + 3.2), SEA.level - 0.5, sa * (SEA.coast + 3.2));
    col.push(cB.r, cB.g, cB.b);
  }
  for (let i = 0; i < seg; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Triangular sail in the XY plane of the boat (bow toward +x, mast at x = 0.5). */
function sailGeometry(pts: [number, number][]): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(pts[0]![0], pts[0]![1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i]![0], pts[i]![1]);
  s.closePath();
  return new THREE.ShapeGeometry(s);
}

/** One white sailing boat: hull, deck cabin, mast, mainsail and jib. About 11 m tall at scale 1. */
export function sailboat(): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xeceee9, roughness: 0.5, metalness: 0, fog: false });
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xf6f3ea, roughness: 0.72, metalness: 0, side: THREE.DoubleSide, fog: false });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x8d9498, roughness: 0.6, metalness: 0.2, fog: false });
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), hullMat);
  hull.scale.set(5.0, 0.85, 1.15);
  hull.position.y = 0.25;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 0.95), hullMat);
  deck.position.set(-0.8, 0.86, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 11.2, 6), darkMat);
  mast.position.set(0.5, 5.9, 0);
  const main = new THREE.Mesh(sailGeometry([[0.35, 1.4], [0.35, 10.6], [-4.4, 1.9]]), sailMat);
  main.position.z = -0.02;
  const jib = new THREE.Mesh(sailGeometry([[0.75, 1.2], [0.75, 9.8], [4.4, 1.35]]), sailMat);
  jib.position.z = 0.02;
  for (const m of [hull, deck, mast, main, jib]) {
    m.castShadow = false;
    m.receiveShadow = false;
    g.add(m);
  }
  return g;
}

/** Add the sea of the Circolo dei Pini to `parent`: water, terrace lawn, cliff, boats and headlands. */
export function addSea(parent: THREE.Group): THREE.Group {
  const group = new THREE.Group();
  group.name = 'sea';
  const water = new THREE.Mesh(
    seaGeometry(),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.4,
      metalness: 0,
      normalMap: waveNormal(),
      normalScale: new THREE.Vector2(0.2, 0.2),
      envMapIntensity: 0.32,
      fog: false,
      side: THREE.DoubleSide,
    }),
  );
  water.name = 'sea-water';
  group.add(water);
  // Far horizon bank (unlit): bright azure fading to pale haze, peeks above the far stand from the court.
  const bank = new THREE.Mesh(
    seaGeometry(BANK, true),
    new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }),
  );
  bank.name = 'sea-horizon';
  group.add(bank);
  // Green maquis terrace round the club, under the bowl, the pines and the garden.
  const lawn = new THREE.Mesh(
    new THREE.CircleGeometry(SEA.coast, 96).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: SEA_COLORS.lawn, roughness: 1, metalness: 0 }),
  );
  lawn.position.y = -0.12;
  lawn.name = 'sea-terrace';
  group.add(lawn);
  const cliff = new THREE.Mesh(
    cliffGeometry(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide }),
  );
  cliff.name = 'sea-cliff';
  group.add(cliff);
  for (const b of BOATS) {
    const boat = sailboat();
    boat.name = 'sea-boat';
    boat.position.set(b.x, SEA.level, b.z);
    boat.rotation.y = b.yaw;
    boat.scale.setScalar(b.s);
    group.add(boat);
  }
  const islandMat = new THREE.MeshBasicMaterial({ color: 0x93a8b6, fog: false });
  for (const isl of ISLANDS) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), islandMat);
    const a = isl.az * D2R;
    m.position.set(Math.cos(a) * isl.r, SEA.level - 1.5, Math.sin(a) * isl.r);
    m.rotation.y = -a;
    m.scale.set(isl.w / 2, isl.h, isl.d / 2);
    m.name = 'sea-island';
    group.add(m);
  }
  parent.add(group);
  return group;
}

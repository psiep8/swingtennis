// Club house with its clock tower for "Club del giardino" (erba), and the clock dial.
// Tappa 9 (29/12 notte, parte 2): the flat vertex-coloured building is gone. Every part now carries real Poly Haven
// CC0 photo materials (pbr.ts, CLUB_KINDS): cream painted rough stucco walls (White Stucco 02), grey slate roof
// (Grey Roof Tiles 02), sandstone block plinth and chimney caps (White Sandstone Bricks 03), dark green painted
// timber and white boards (White Planks Clean). UVs are projected in metres (boxUV), so the photos run continuous over walls,
// gables, roof slopes and tower. Windows keep a dark reflective glass. Invented architecture, generated here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxUV, loadPbrKinds, pbrMaterial, CLUB_KINDS, PBR_TILES, type PbrLibrary } from './pbr.ts';

const WALL = 0xfaf3e2; // bright cream render (tint on the rough stucco photo)
const TRIM = 0x2c5745; // dark club green (tint on the white planks photo)
const ROOF = 0xdde5ee; // slate photo kept close to its own blue-grey, only a little cooler
const FASCIA = 0xfbf8f0; // white painted boards
const GLASS = 0x263744;
const PLINTH = 0xd6c4a8; // sandstone blocks (tint on the stone photo)

/** Photo material buckets of the building: one merged mesh and one material each. */
type Bucket = 'wall' | 'stone' | 'slate' | 'trim' | 'white' | 'glass';
const TILES: Record<Bucket, number> = {
  wall: PBR_TILES.plaster,
  stone: PBR_TILES.stone,
  slate: PBR_TILES.slate,
  trim: PBR_TILES.planks,
  white: PBR_TILES.planks,
  glass: 1,
};

/** Clock dial: cream face, dark green rim, gold inner line, minute ticks and hands at ten past ten. */
function clockTexture(): THREE.CanvasTexture {
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const g = cv.getContext('2d')!;
  const c = S / 2;
  const R = S * 0.46;
  g.fillStyle = '#f3ecd8';
  g.beginPath();
  g.arc(c, c, R, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = S * 0.055;
  g.strokeStyle = '#244a3a';
  g.beginPath();
  g.arc(c, c, R - S * 0.028, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = S * 0.012;
  g.strokeStyle = '#b8913a';
  g.beginPath();
  g.arc(c, c, R - S * 0.075, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const big = i % 5 === 0;
    const r0 = R - S * (big ? 0.19 : 0.13);
    const r1 = R - S * 0.095;
    g.lineWidth = big ? S * 0.022 : S * 0.008;
    g.strokeStyle = '#1f3a2e';
    g.beginPath();
    g.moveTo(c + Math.sin(a) * r0, c - Math.cos(a) * r0);
    g.lineTo(c + Math.sin(a) * r1, c - Math.cos(a) * r1);
    g.stroke();
  }
  const hand = (a: number, len: number, w: number) => {
    g.lineWidth = w;
    g.lineCap = 'round';
    g.strokeStyle = '#16261f';
    g.beginPath();
    g.moveTo(c, c);
    g.lineTo(c + Math.sin(a) * len, c - Math.cos(a) * len);
    g.stroke();
  };
  hand(((10 + 10 / 60) / 12) * Math.PI * 2, R * 0.5, S * 0.036);
  hand((10 / 60) * Math.PI * 2, R * 0.78, S * 0.024);
  g.fillStyle = '#b8913a';
  g.beginPath();
  g.arc(c, c, S * 0.032, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Club house with the clock tower behind the far stand, left of the centre line. */
export async function addClubhouse(court: THREE.Group, base: string): Promise<void> {
  const lib: PbrLibrary = await loadPbrKinds(base, CLUB_KINDS); // empty offline: flat fallback colours
  const buckets: Record<Bucket, THREE.BufferGeometry[]> = { wall: [], stone: [], slate: [], trim: [], white: [], glass: [] };
  /** Non-indexed copy with photo UVs in tiles: box projection in metres (pbr.ts boxUV). */
  const photo = (geo: THREE.BufferGeometry, tile: number): THREE.BufferGeometry => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const pos = g.attributes.position as THREE.BufferAttribute;
    g.setAttribute('uv', new THREE.BufferAttribute(boxUV(pos.array as ArrayLike<number>, tile), 2));
    return g;
  };
  const put = (bucket: Bucket, geo: THREE.BufferGeometry): void => {
    buckets[bucket].push(photo(geo, TILES[bucket]));
  };
  const bx = (w: number, h: number, d: number, x: number, y: number, z: number, bucket: Bucket): void => {
    put(bucket, new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  };
  /** Flat triangle in the XY plane at depth z (gable ends). */
  const tri = (ax: number, ay: number, bx2: number, by: number, cx: number, cy: number, z: number, bucket: Bucket): void => {
    const s = new THREE.Shape();
    s.moveTo(ax, ay);
    s.lineTo(bx2, by);
    s.lineTo(cx, cy);
    s.closePath();
    put(bucket, new THREE.ShapeGeometry(s).translate(0, 0, z));
  };

  // ---- Main pavilion ----
  const CX = 31.7;
  const CZ = 3.6;
  const DX = 7.0;
  const DZ = 14.0;
  const EAVE = 6.55;
  const RIDGE = 10.0;
  const x0 = CX - DX / 2;
  const x1 = CX + DX / 2;
  const z0 = CZ - DZ / 2 - 0.55;
  const z1 = CZ + DZ / 2 + 0.55;
  bx(DX, EAVE, DZ, CX, EAVE / 2, CZ, 'wall'); // stucco walls
  bx(DX + 0.1, 0.9, DZ + 0.1, CX, 0.45, CZ, 'stone'); // sandstone block plinth
  // Slate roof: two slopes, eave overhang 0.5 m, gable overhang 0.55 m.
  const EA = 6.15;
  const OV = 0.5;
  const ang = Math.atan2(RIDGE - EA, OV);
  const L = Math.hypot(OV, RIDGE - EA) + 0.14;
  for (const s of [-1, 1]) {
    const g = new THREE.BoxGeometry(L, 0.18, z1 - z0);
    g.rotateZ(-s * ang);
    g.translate(CX + (s * OV) / 2, (EA + RIDGE) / 2, (z0 + z1) / 2);
    put('slate', g);
  }
  bx(0.42, 0.14, z1 - z0 + 0.06, CX, RIDGE + 0.11, (z0 + z1) / 2, 'trim'); // green ridge cap
  bx(0.08, 0.24, z1 - z0, CX - DX / 2 - 0.47, EA - 0.03, (z0 + z1) / 2, 'white'); // white fascia boards
  bx(0.08, 0.24, z1 - z0, CX + DX / 2 + 0.47, EA - 0.03, (z0 + z1) / 2, 'white');
  tri(x0, EAVE, x1, EAVE, CX, RIDGE - 0.04, CZ - DZ / 2, 'wall'); // stucco gable ends
  tri(x0, EAVE, x1, EAVE, CX, RIDGE - 0.04, CZ + DZ / 2, 'wall');
  // Chimneys on the ridge: stucco shaft, sandstone cap.
  for (const z of [-0.4, 6.2]) {
    bx(0.75, 2.0, 0.95, CX, 9.6, z, 'wall');
    bx(0.95, 0.18, 1.15, CX, 10.65, z, 'stone');
  }
  // Upper-floor sash windows on the court facade and on the right-hand gable end; door on the plinth.
  for (const z of [-1.9, 0.4, 2.7, 5.0, 7.3]) {
    bx(0.07, 1.8, 1.02, x0 - 0.015, 4.9, z, 'white');
    bx(0.07, 1.5, 0.7, x0 - 0.045, 4.9, z, 'glass');
    bx(0.07, 0.06, 0.72, x0 - 0.075, 4.9, z, 'white'); // sash bar
  }
  for (const x of [CX - 1.6, CX + 1.6]) {
    bx(1.02, 1.8, 0.07, x, 4.9, CZ - DZ / 2 - 0.015, 'white');
    bx(0.7, 1.5, 0.07, x, 4.9, CZ - DZ / 2 - 0.045, 'glass');
  }
  bx(0.1, 2.5, 1.5, x0 - 0.03, 2.15, 4.2, 'trim'); // green timber club door
  // ---- Clock tower at the left end of the pavilion ----
  const TX = 30.4;
  const TZ = 10.9;
  const TW = 3.0;
  const TH = 14.8;
  bx(TW + 0.3, 1.4, TW + 0.3, TX, 0.7, TZ, 'stone');
  bx(TW, TH, TW, TX, TH / 2, TZ, 'wall');
  bx(TW + 0.14, 0.22, TW + 0.14, TX, 8.6, TZ, 'trim'); // green string courses
  bx(TW + 0.16, 0.26, TW + 0.16, TX, 11.35, TZ, 'trim');
  bx(TW + 0.34, 0.26, TW + 0.34, TX, TH - 0.1, TZ, 'white'); // white cornice
  const cap = new THREE.ConeGeometry((TW + 0.5) * Math.SQRT1_2, 3.2, 4, 1);
  cap.rotateY(Math.PI / 4);
  cap.translate(TX, TH + 1.6, TZ);
  put('slate', cap);
  bx(0.08, 1.1, 0.08, TX, TH + 3.7, TZ, 'trim'); // finial
  // Arrow-slit windows on the two court sides of the tower.
  bx(0.06, 0.95, 0.3, TX - TW / 2 - 0.02, 9.95, TZ, 'glass');
  bx(0.3, 0.95, 0.06, TX, 9.95, TZ - TW / 2 - 0.02, 'glass');

  // One mesh per photo material. Without textures pbrMaterial falls back to the same flat colours as before.
  const mats: Record<Bucket, THREE.Material> = {
    wall: pbrMaterial(lib, 'plaster', { color: WALL, roughness: 0.92, gain: 1.16, side: THREE.DoubleSide, normal: 1.25 }),
    stone: pbrMaterial(lib, 'stone', { color: PLINTH, roughness: 0.9, gain: 1.05, normal: 1.1 }),
    slate: pbrMaterial(lib, 'slate', { color: ROOF, roughness: 0.84, gain: 1.22, normal: 1.2 }),
    trim: pbrMaterial(lib, 'planks', { color: TRIM, roughness: 0.82, gain: 1.35 }),
    white: pbrMaterial(lib, 'planks', { color: FASCIA, roughness: 0.86, gain: 1.0 }),
    glass: new THREE.MeshStandardMaterial({ color: GLASS, roughness: 0.16, metalness: 0.1, envMapIntensity: 1.3 }),
  };
  const house = new THREE.Group();
  house.name = 'club-house';
  for (const bucket of Object.keys(buckets) as Bucket[]) {
    const list = buckets[bucket];
    if (list.length === 0) continue;
    const merged = mergeGeometries(list);
    for (const p of list) p.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mats[bucket]);
    mesh.name = `club-house-${bucket}`;
    mesh.castShadow = bucket === 'slate' || bucket === 'wall';
    mesh.receiveShadow = true;
    house.add(mesh);
  }
  court.add(house);

  // Clock faces on the two sides that look at the court (-x and -z).
  const face = new THREE.PlaneGeometry(2.1, 2.1);
  const clockGeo = mergeGeometries([
    face.clone().rotateY(-Math.PI / 2).translate(TX - TW / 2 - 0.03, 12.7, TZ),
    face.clone().rotateY(Math.PI).translate(TX, 12.7, TZ - TW / 2 - 0.03),
  ])!;
  face.dispose();
  const clock = new THREE.Mesh(
    clockGeo,
    new THREE.MeshStandardMaterial({ map: clockTexture(), roughness: 0.7, metalness: 0, alphaTest: 0.5 }),
  );
  clock.name = 'club-clock';
  court.add(clock);
}

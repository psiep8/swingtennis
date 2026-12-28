// Club house of the "Grande catino" (cemento, Tappa 12): a grand evening club pavilion behind the far stand, left of
// the big screen. Invented architecture, built here from the CC0 photo sets already in the project (pbr.ts):
// red brick ground floor, cream stucco upper floors (White Stucco 02), sandstone plinth, piers, string courses,
// window surrounds, cornices and steps (White Sandstone Bricks 03), hipped slate roof and belvedere cap (Grey Roof
// Tiles 02), painted timber boards, sash frames and doors (White Planks Clean), concrete photo paving. It is dusk:
// about half the sash windows and all the belvedere windows glow warm, with lit wall lanterns and lamp posts. In
// front: a photo-paved forecourt with stone kerbs and a lighter path, four lamps and clipped 3D hedges built with
// hedges.ts buildHedgeBlocks (photo foliage core + fine sprig fringe, the same quality as the Club del giardino).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxUV, CLUB_KINDS, loadPbrKinds, pbrMaterial, PBR_TILES, type PbrKind, type PbrLibrary } from './pbr.ts';
import { buildHedgeBlocks, type HedgeBlock } from './hedges.ts';

/** Pure numbers of the club house site, tested in node (world metres; the bowl is behind at x < 56). */
export const CATINO_CLUB = {
  cx: 71.5, cz: -25.5, dx: 15, dz: 27, // main block: x 64..79, z -39..-12
  plinth: 1.2, stringY: 6.2, eave: 17.0, roofEave: 17.7, ridge: 23.2, overhang: 0.65,
  // raised belvedere over the roof centre: walls 17.0..25.6, slate cap to 28.5, finial above
  tower: { cx: 72.2, cz: -25.5, dx: 8.8, dz: 12.0, base: 17.0, top: 25.6, apex: 28.5 },
  plaza: { x0: 55, x1: 64, z0: -40, z1: -12 },
  porch: { x0: 61.2, x1: 64, z0: -31, z1: -20, floor: 0.85 },
} as const;

/** Parterre hedges of the forecourt: two long beds along the path to the porch steps and two against the façade. */
export const CATINO_HEDGES: HedgeBlock[] = [
  { x: 58.0, z: -30.3, w: 6.0, d: 1.9, h: 1.15 },
  { x: 58.0, z: -20.7, w: 6.0, d: 1.9, h: 1.15 },
  { x: 63.0, z: -34.85, w: 1.5, d: 6.0, h: 1.25 },
  { x: 63.0, z: -16.15, w: 1.5, d: 6.0, h: 1.25 },
];

/** Lamp posts flanking the path on the forecourt (x, z). */
export const CATINO_LAMPS: [number, number][] = [
  [56.0, -28.7], [56.0, -22.3], [59.6, -28.7], [59.6, -22.3],
];

type Bucket = 'brick' | 'plaster' | 'stone' | 'slate' | 'white' | 'trim' | 'door' | 'glass' | 'lit' | 'metal' | 'lamp' | 'pot' | 'paving' | 'path';
const TILES: Record<Bucket, number> = {
  brick: PBR_TILES.brick, plaster: PBR_TILES.plaster, stone: PBR_TILES.stone, slate: PBR_TILES.slate,
  white: PBR_TILES.planks, trim: PBR_TILES.planks, door: PBR_TILES.planks, glass: 1, lit: 1, metal: 1, lamp: 1,
  pot: 0.5, paving: PBR_TILES.concrete, path: PBR_TILES.stone,
};

/** Add the club house, forecourt, lamps and 3D hedges of the Grande catino to `court`. */
export async function addCatinoClub(court: THREE.Group, base: string, pbr: PbrLibrary): Promise<void> {
  const extra = await loadPbrKinds(base, ['brick', ...CLUB_KINDS] as PbrKind[]);
  const lib: PbrLibrary = { ...pbr, ...extra };
  const buckets: Record<Bucket, THREE.BufferGeometry[]> = {
    brick: [], plaster: [], stone: [], slate: [], white: [], trim: [], door: [], glass: [], lit: [], metal: [],
    lamp: [], pot: [], paving: [], path: [],
  };
  const put = (b: Bucket, geo: THREE.BufferGeometry): void => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const pos = g.attributes.position as THREE.BufferAttribute;
    g.setAttribute('uv', new THREE.BufferAttribute(boxUV(pos.array as ArrayLike<number>, TILES[b]), 2));
    buckets[b].push(g);
  };
  const bx = (b: Bucket, w: number, h: number, d: number, x: number, y: number, z: number): void => {
    put(b, new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  };
  /** Flat polygon (3 or 4 corners) facing `out`: winding is flipped when needed so the normal points outward. */
  const face = (b: Bucket, pts: [number, number, number][], out: [number, number, number]): void => {
    const p = pts.map((q) => [...q] as [number, number, number]);
    const e1 = new THREE.Vector3(...p[1]!).sub(new THREE.Vector3(...p[0]!));
    const e2 = new THREE.Vector3(...p[2]!).sub(new THREE.Vector3(...p[0]!));
    const n = e1.cross(e2);
    if (n.x * out[0] + n.y * out[1] + n.z * out[2] < 0) {
      if (p.length === 3) { const t = p[1]!; p[1] = p[2]!; p[2] = t; } else { const t = p[1]!; p[1] = p[3]!; p[3] = t; }
    }
    const tri = p.length === 3 ? [...p[0]!, ...p[1]!, ...p[2]!] : [...p[0]!, ...p[1]!, ...p[2]!, ...p[0]!, ...p[2]!, ...p[3]!];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
    g.computeVertexNormals();
    put(b, g);
  };

  const C = CATINO_CLUB;
  const { cx, cz, dx, dz, plinth, eave, roofEave, ridge, overhang: OV, tower: T, porch: P } = C;
  const x0 = cx - dx / 2;
  const x1 = cx + dx / 2;
  const z0 = cz - dz / 2;
  const z1 = cz + dz / 2;
  const wallH = eave - C.stringY - 0.36;

  // ---- Main block: sandstone plinth, brick ground floor, stucco upper floors, stone piers and cornice ----
  bx('stone', dx + 0.3, plinth, dz + 0.3, cx, plinth / 2, cz);
  bx('brick', dx, C.stringY - plinth, dz, cx, (C.stringY + plinth) / 2, cz);
  bx('stone', dx + 0.28, 0.36, dz + 0.28, cx, C.stringY + 0.18, cz);
  bx('plaster', dx, wallH, dz, cx, C.stringY + 0.36 + wallH / 2, cz);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx('stone', 0.72, wallH, 0.72, cx + (sx * dx) / 2, C.stringY + 0.36 + wallH / 2, cz + (sz * dz) / 2);
  bx('stone', dx + 0.64, 0.55, dz + 0.64, cx, eave + 0.275, cz);
  // Hipped slate roof: white eaves boards, four slopes (same pitch all round), metal ridge cap.
  const xa = x0 - OV, xb = x1 + OV, za = z0 - OV, zb = z1 + OV;
  bx('white', 0.1, 0.28, zb - za, xa, roofEave - 0.08, cz);
  bx('white', 0.1, 0.28, zb - za, xb, roofEave - 0.08, cz);
  bx('white', xb - xa, 0.28, 0.1, cx, roofEave - 0.08, za);
  bx('white', xb - xa, 0.28, 0.1, cx, roofEave - 0.08, zb);
  const rz0 = z0 + dx / 2;
  const rz1 = z1 - dx / 2;
  face('slate', [[xa, roofEave, za], [xa, roofEave, zb], [cx, ridge, rz1], [cx, ridge, rz0]], [-1, 1, 0]);
  face('slate', [[xb, roofEave, za], [xb, roofEave, zb], [cx, ridge, rz1], [cx, ridge, rz0]], [1, 1, 0]);
  face('slate', [[xa, roofEave, za], [xb, roofEave, za], [cx, ridge, rz0]], [0, 1, -1]);
  face('slate', [[xa, roofEave, zb], [xb, roofEave, zb], [cx, ridge, rz1]], [0, 1, 1]);
  bx('metal', 0.34, 0.12, rz1 - rz0 + 0.3, cx, ridge + 0.05, cz);
  // Chimneys on the ridge: brick shafts, sandstone caps, terracotta pots.
  for (const z of [-35, -16]) {
    bx('brick', 0.95, 3.4, 1.05, cx, 23.5, z);
    bx('stone', 1.2, 0.22, 1.3, cx, 25.31, z);
    for (const s of [-1, 1]) put('pot', new THREE.CylinderGeometry(0.15, 0.18, 0.62, 10).translate(cx, 25.73, z + s * 0.27));
  }

  // ---- Belvedere over the roof centre: stucco walls, stone piers and bands, slate pyramid cap, finial ----
  const tx0 = T.cx - T.dx / 2, tx1 = T.cx + T.dx / 2, tz0 = T.cz - T.dz / 2, tz1 = T.cz + T.dz / 2;
  bx('plaster', T.dx, T.top - T.base, T.dz, T.cx, (T.base + T.top) / 2, T.cz);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx('stone', 0.56, T.top - T.base, 0.56, T.cx + (sx * T.dx) / 2, (T.base + T.top) / 2, T.cz + (sz * T.dz) / 2);
  bx('stone', T.dx + 0.24, 0.26, T.dz + 0.24, T.cx, 20.95, T.cz);
  bx('stone', T.dx + 0.5, 0.4, T.dz + 0.5, T.cx, T.top - 0.2, T.cz);
  const co = 0.45; // cap overhang beyond the belvedere walls
  face('slate', [[tx0 - co, T.top, tz0 - co], [tx1 + co, T.top, tz0 - co], [T.cx, T.apex, T.cz]], [0, 1, -1]);
  face('slate', [[tx0 - co, T.top, tz1 + co], [tx1 + co, T.top, tz1 + co], [T.cx, T.apex, T.cz]], [0, 1, 1]);
  face('slate', [[tx0 - co, T.top, tz0 - co], [tx0 - co, T.top, tz1 + co], [T.cx, T.apex, T.cz]], [-1, 1, 0]);
  face('slate', [[tx1 + co, T.top, tz0 - co], [tx1 + co, T.top, tz1 + co], [T.cx, T.apex, T.cz]], [1, 1, 0]);
  put('metal', new THREE.CylinderGeometry(0.045, 0.06, 0.9, 8).translate(T.cx, 28.9, T.cz));
  put('metal', new THREE.SphereGeometry(0.15, 10, 8).translate(T.cx, 29.0, T.cz));

  // ---- Windows: tall sash windows on all four façades; about half of them glow warm for the evening ----
  /** Window on an x-facing wall (axis 'x', `at` = z) or z-facing wall (axis 'z', `at` = x); s = outward sign. */
  const win = (axis: 'x' | 'z', wall: number, s: 1 | -1, at: number, yc: number, lit: boolean, w = 1.3, h = 2.7): void => {
    const layer = (b: Bucket, off: number, t: number, bw: number, bh: number, dy = 0): void => {
      if (axis === 'x') bx(b, t, bh, bw, wall + s * off, yc + dy, at);
      else bx(b, bw, bh, t, at, yc + dy, wall + s * off);
    };
    layer('stone', 0.02, 0.12, w + 0.36, h + 0.36); // stone surround
    layer('white', 0.05, 0.08, w, h); // sash frame
    layer(lit ? 'lit' : 'glass', 0.085, 0.07, w - 0.26, h - 0.26); // pane, 3 cm proud of the frame (visible)
    layer('white', 0.125, 0.05, w - 0.26, 0.07); // sash bar and mullion
    layer('white', 0.125, 0.05, 0.07, h - 0.26);
    layer('stone', 0.12, 0.32, w + 0.56, 0.16, -h / 2 - 0.08); // sill
  };
  const isLit = (k: number, mod: number, thr: number): boolean => ((k * 5 + 3) % mod) < thr;
  const colZ = [-36.6, -33.9, -31.2, -28.5, -25.8, -23.1, -20.4, -17.7, -15.0];
  colZ.forEach((z, i) => {
    win('x', x0, -1, z, 9.35, isLit(i, 7, 4), 1.3, 2.8); // front, piano nobile
    win('x', x0, -1, z, 13.9, isLit(i + 2, 7, 3), 1.3, 2.5); // front, second floor
    win('x', x1, 1, z, 9.35, isLit(i + 1, 7, 4), 1.3, 2.8); // back
    win('x', x1, 1, z, 13.9, isLit(i + 3, 7, 3), 1.3, 2.5);
  });
  for (const [z, lit] of [[-36.5, true], [-33.6, true], [-17.4, true], [-14.5, false]] as const) win('x', x0, -1, z, 3.9, lit, 1.35, 2.6); // brick ground floor beside the porch
  const colX = [66.9, 70.4, 73.6, 77.1];
  colX.forEach((x, i) => {
    for (const [wall, s, k] of [[z0, -1, 0], [z1, 1, 2]] as const) {
      win('z', wall, s, x, 9.35, isLit(i + k, 6, 3), 1.3, 2.8);
      win('z', wall, s, x, 13.9, isLit(i + k + 1, 6, 3), 1.3, 2.5);
    }
  });
  for (const [x, lit] of [[67.2, true], [76.6, false]] as const) {
    win('z', z0, -1, x, 3.9, lit, 1.35, 2.6);
    win('z', z1, 1, x, 3.9, lit, 1.35, 2.6);
  }
  for (const z of [-29.0, -25.5, -22.0]) { win('x', tx0, -1, z, 22.85, true, 1.05, 3.0); win('x', tx1, 1, z, 22.85, true, 1.05, 3.0); } // belvedere
  for (const x of [70.2, T.cx, 74.2]) { win('z', tz0, -1, x, 22.85, true, 1.05, 3.0); win('z', tz1, 1, x, 22.85, true, 1.05, 3.0); }

  // ---- Porch: stone floor and steps, four stone columns, entablature with white frieze, slate lean-to roof ----
  const pcz = (P.z0 + P.z1) / 2, pw = P.z1 - P.z0;
  bx('stone', P.x1 - P.x0 + 0.1, 0.35, pw, (P.x0 + P.x1) / 2 + 0.05, P.floor - 0.175, pcz);
  for (let i = 0; i < 3; i++) {
    const top = P.floor - 0.21 * (i + 1);
    bx('stone', 0.42, top, 5.2, P.x0 - 0.2 - i * 0.38, top / 2, pcz);
  }
  for (const z of [-30.3, -27.4, -23.6, -20.7]) {
    bx('stone', 0.62, 0.34, 0.62, 61.65, P.floor + 0.17, z); // base
    put('stone', new THREE.CylinderGeometry(0.21, 0.25, 3.6, 14).translate(61.65, P.floor + 2.14, z)); // shaft
    bx('stone', 0.6, 0.24, 0.6, 61.65, P.floor + 4.06, z); // capital
  }
  bx('stone', 2.95, 0.56, pw + 0.5, 62.65, 5.31, pcz); // entablature
  bx('white', 2.7, 0.2, pw + 0.3, 62.65, 5.69, pcz); // white frieze
  put('slate', new THREE.BoxGeometry(3.5, 0.16, pw + 0.9).rotateZ(0.368).translate(62.45, 6.8, pcz));
  bx('white', 0.1, 0.24, pw + 0.9, 60.86, 6.02, pcz); // outer fascia of the lean-to
  // Entrance: sandstone portal, timber door, glowing fanlight and sidelights, two wall lanterns.
  bx('stone', 0.14, 3.8, 3.25, x0 - 0.04, P.floor + 1.9, pcz);
  bx('door', 0.1, 3.25, 2.3, x0 - 0.1, P.floor + 1.625, pcz);
  bx('trim', 0.06, 3.25, 0.06, x0 - 0.15, P.floor + 1.625, pcz);
  bx('lit', 0.1, 0.42, 2.3, x0 - 0.09, P.floor + 3.47, pcz);
  for (const s of [-1, 1]) {
    bx('lit', 0.1, 2.5, 0.32, x0 - 0.09, P.floor + 1.35, pcz + s * 1.14);
    bx('metal', 0.26, 0.06, 0.06, x0 - 0.13, 3.35, pcz + s * 2.55);
    bx('lamp', 0.18, 0.34, 0.18, x0 - 0.26, 3.18, pcz + s * 2.55);
  }

  // ---- Forecourt: photo-paved plaza with stone kerbs, lighter stone path, four lamp posts ----
  const PL = C.plaza;
  const plx = (PL.x0 + PL.x1) / 2, plz = (PL.z0 + PL.z1) / 2;
  bx('paving', PL.x1 - PL.x0, 0.08, PL.z1 - PL.z0, plx, 0.0, plz);
  bx('path', 5.2, 0.06, 3.2, 57.9, 0.07, pcz);
  bx('stone', 0.28, 0.26, PL.z1 - PL.z0 + 0.3, PL.x0 + 0.14, 0.13, plz);
  bx('stone', 9.0, 0.26, 0.28, plx, 0.13, PL.z0 + 0.14);
  bx('stone', 9.0, 0.26, 0.28, plx, 0.13, PL.z1 - 0.14);
  for (const [lx, lz] of CATINO_LAMPS) {
    put('metal', new THREE.CylinderGeometry(0.2, 0.27, 0.55, 10).translate(lx, 0.32, lz));
    put('metal', new THREE.CylinderGeometry(0.07, 0.1, 3.2, 10).translate(lx, 2.19, lz));
    put('metal', new THREE.CylinderGeometry(0.15, 0.15, 0.12, 10).translate(lx, 3.85, lz));
    bx('lamp', 0.34, 0.52, 0.34, lx, 4.17, lz);
    put('metal', new THREE.ConeGeometry(0.34, 0.32, 4, 1).rotateY(Math.PI / 4).translate(lx, 4.59, lz));
    put('metal', new THREE.SphereGeometry(0.07, 8, 6).translate(lx, 4.78, lz));
  }

  // ---- Photo materials (same CC0 sets as the Club del giardino house); lit panes and lamps glow warm ----
  const mats: Record<Bucket, THREE.Material> = {
    brick: pbrMaterial(lib, 'brick', { color: 0xeac6aa, roughness: 0.92, gain: 1.2, side: THREE.DoubleSide }),
    plaster: pbrMaterial(lib, 'plaster', { color: 0xf6e9cf, roughness: 0.92, gain: 1.16, side: THREE.DoubleSide, normal: 1.15 }),
    stone: pbrMaterial(lib, 'stone', { color: 0xf0e3c8, roughness: 0.9, gain: 1.06, normal: 1.05 }),
    slate: pbrMaterial(lib, 'slate', { color: 0xa7b1c0, roughness: 0.86, gain: 1.12, normal: 1.2, side: THREE.DoubleSide }),
    white: pbrMaterial(lib, 'planks', { color: 0xf2ead8, roughness: 0.86, gain: 0.95 }),
    trim: pbrMaterial(lib, 'planks', { color: 0x384c40, roughness: 0.82, gain: 1.25 }),
    door: pbrMaterial(lib, 'planks', { color: 0x8a5434, roughness: 0.82, gain: 1.2 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x1e2c38, roughness: 0.18, metalness: 0.1, envMapIntensity: 1.5 }),
    lit: new THREE.MeshStandardMaterial({ color: 0x4a3624, emissive: 0xffb055, emissiveIntensity: 1.35, roughness: 0.5 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.55, metalness: 0.45 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0x6b5a3c, emissive: 0xffcf8a, emissiveIntensity: 2.2, roughness: 0.5 }),
    pot: new THREE.MeshStandardMaterial({ color: 0xb26a4e, roughness: 0.86 }),
    paving: pbrMaterial(lib, 'concrete', { color: 0xbdb2a0, roughness: 0.95, gain: 1.05 }),
    path: pbrMaterial(lib, 'stone', { color: 0xe2d8c4, roughness: 0.92, gain: 1.06 }),
  };
  // The dusk HDRI is a weak light (environment 0.16): a little more ambient keeps the photos readable, like the village.
  for (const k of ['brick', 'plaster', 'stone', 'white', 'slate', 'paving', 'path'] as const) (mats[k] as THREE.MeshStandardMaterial).envMapIntensity = 1.5;

  const house = new THREE.Group();
  house.name = 'catino-club-house';
  for (const b of Object.keys(buckets) as Bucket[]) {
    const list = buckets[b];
    if (list.length === 0) continue;
    const merged = mergeGeometries(list);
    for (const g of list) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mats[b]);
    mesh.name = `catino-club-house-${b}`;
    mesh.castShadow = b === 'slate' || b === 'plaster' || b === 'brick' || b === 'stone';
    mesh.receiveShadow = true;
    house.add(mesh);
  }
  court.add(house);

  // ---- Evening glow: two real point lights over the forecourt. The floodlight key shines from behind the house,
  // so without them the court-facing façades read as a dark block; warm, like the lamps and the lit windows.
  // They cost about 4 fps on the hard court (105.5 -> 101.8 fps on the far view), paid to keep the photos readable.
  for (const z of [-32.6, -18.4]) {
    const glow = new THREE.PointLight(0xffc98a, 130, 48, 2);
    glow.position.set(56.8, 7.4, z);
    glow.name = 'catino-club-glow';
    court.add(glow);
  }

  // ---- 3D hedges: the same photo foliage core + sprig fringe as the Club del giardino corner hedges ----
  const hedges = await buildHedgeBlocks(CATINO_HEDGES, base, 'catino-hedges', 4471);
  hedges.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) (m.material as THREE.MeshStandardMaterial).envMapIntensity = 1.5;
  });
  court.add(hedges);
}

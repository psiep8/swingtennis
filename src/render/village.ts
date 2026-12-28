// Little British village round the Club del giardino (Tappa 11, owner's request: "un quartierino britannico" with
// real 3D houses instead of the wasteland seen from above). Invented architecture, built here from the CC0 photo
// materials already in the project (pbr.ts: cream stucco, red brick, sandstone, slate roof tiles, painted timber)
// and the hedge foliage photo: forty-five cottages (one or two storeys, gabled slate or warm tile roofs, brick
// chimneys with pots, white sash windows, coloured doors under a little porch hood, low front garden hedge) and a
// village church with a stone tower and slate spire, all merged into one mesh per material. A curved lane with a
// driveway to the club house and a back lane serve the houses. Positions are pure data, tested in node.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxUV, CLUB_KINDS, loadPbrKinds, pbrMaterial, PBR_TILES, type PbrKind, type PbrLibrary } from './pbr.ts';
import { LANE_R, LANE_WIDTH, VILLAGE_CHURCH, VILLAGE_HOUSES, type House } from './villagePlan.ts';
export { nearVillage, VILLAGE_CHURCH, VILLAGE_HOUSES, type House } from './villagePlan.ts';
type Bucket = 'render' | 'brick' | 'stone' | 'slate' | 'tile' | 'white' | 'trim' | 'door' | 'glass' | 'pot' | 'hedge' | 'lane';
const TILES: Record<Bucket, number> = {
  render: PBR_TILES.plaster,
  brick: PBR_TILES.brick,
  stone: PBR_TILES.stone,
  slate: PBR_TILES.slate,
  tile: PBR_TILES.slate,
  white: PBR_TILES.planks,
  trim: PBR_TILES.planks,
  door: PBR_TILES.planks,
  glass: 1,
  pot: 0.5,
  hedge: 1.15,
  lane: PBR_TILES.concrete,
};

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Gable triangle in the YZ plane at x, facing `dir` (+1 = +x). */
function gableX(x: number, y0: number, z0: number, z1: number, yr: number, dir: 1 | -1): THREE.BufferGeometry {
  const p = dir > 0 ? [x, y0, z0, x, yr, (z0 + z1) / 2, x, y0, z1] : [x, y0, z0, x, y0, z1, x, yr, (z0 + z1) / 2];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
  g.computeVertexNormals();
  return g;
}

/** Gable triangle in the XY plane at z, facing `dir` (+1 = +z). */
function gableZ(z: number, x0: number, x1: number, y0: number, yr: number, dir: 1 | -1): THREE.BufferGeometry {
  const xm = (x0 + x1) / 2;
  const p = dir > 0 ? [x0, y0, z, x1, y0, z, xm, yr, z] : [x0, y0, z, xm, yr, z, x1, y0, z];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
  g.computeVertexNormals();
  return g;
}

/** Add the village (houses, church, lanes) to the backdrop group. `base` is the public/ base URL. */
export async function addVillage(group: THREE.Group, base: string): Promise<void> {
  const [clubLib, brickLib, hedgeMap, hedgeNormal] = await Promise.all([
    loadPbrKinds(base, CLUB_KINDS),
    loadPbrKinds(base, ['brick'] as PbrKind[]),
    new THREE.TextureLoader().loadAsync(`${base}textures/hedgeleaf-color.webp`).catch(() => null),
    new THREE.TextureLoader().loadAsync(`${base}textures/hedgeleaf-normal.webp`).catch(() => null),
  ]);
  const lib: PbrLibrary = { ...clubLib, ...brickLib };
  for (const t of [hedgeMap, hedgeNormal]) {
    if (!t) continue;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
  }
  if (hedgeMap) hedgeMap.colorSpace = THREE.SRGBColorSpace;
  const buckets: Record<Bucket, THREE.BufferGeometry[]> = { render: [], brick: [], stone: [], slate: [], tile: [], white: [], trim: [], door: [], glass: [], pot: [], hedge: [], lane: [] };
  const put = (b: Bucket, geo: THREE.BufferGeometry, m: THREE.Matrix4): void => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(m);
    const pos = g.attributes.position as THREE.BufferAttribute;
    g.setAttribute('uv', new THREE.BufferAttribute(boxUV(pos.array as Float32Array, TILES[b]), 2));
    buckets[b].push(g);
  };
  const rnd = seeded(7711);

  // ---- Cottages ----
  const cottage = (hs: House): void => {
    const M0 = new THREE.Matrix4().makeRotationY(hs.yaw).setPosition(hs.x, 0, hs.z);
    const bx = (b: Bucket, w: number, h: number, d: number, x: number, y: number, z: number): void => {
      put(b, new THREE.BoxGeometry(w, h, d).translate(x, y, z), M0);
    };
    const { w: W, d: D, storeys: S } = hs;
    const wall: Bucket = hs.wall;
    const roof: Bucket = hs.roof;
    const E = 0.35 + (S === 1 ? 3.05 : 5.35); // eave height
    const RH = (S === 1 ? 1.95 : 2.45) + rnd() * 0.25; // roof rise
    const R = E + RH; // ridge height
    bx('stone', W + 0.12, 0.5, D + 0.12, 0, 0.25, 0); // plinth
    bx(wall, W, E - 0.35, D, 0, 0.35 + (E - 0.35) / 2, 0); // walls
    put(wall, gableX(W / 2, E, -D / 2, D / 2, R - 0.03, 1), M0);
    put(wall, gableX(-W / 2, E, -D / 2, D / 2, R - 0.03, -1), M0);
    const OV = 0.38, OVG = 0.32, L = Math.hypot(D / 2 + OV, RH) + 0.14, ang = Math.atan2(RH, D / 2 + OV);
    for (const s of [1, -1]) {
      const g = new THREE.BoxGeometry(W + 2 * OVG, 0.16, L);
      g.rotateX(s * ang);
      g.translate(0, (E + R) / 2, (s * (D / 2 + OV)) / 2);
      put(roof, g, M0);
    }
    bx(roof, W + 2 * OVG + 0.06, 0.13, 0.3, 0, R + 0.07, 0); // ridge cap
    bx('white', W + 2 * OVG - 0.05, 0.14, 0.09, 0, E - 0.03, D / 2 + OV - 0.05); // painted fascia boards
    bx('white', W + 2 * OVG - 0.05, 0.14, 0.09, 0, E - 0.03, -(D / 2 + OV - 0.05));
    // Brick chimneys on the ridge with two terracotta pots each.
    const chx = rnd() < 0.45 ? [-W * (0.2 + rnd() * 0.12)] : [W * 0.27, -W * 0.27];
    for (const cx of chx) {
      bx('brick', 0.78, 1.95, 0.62, cx, R + 0.68, 0);
      bx('stone', 0.94, 0.14, 0.78, cx, R + 1.72, 0);
      for (const px of [-0.2, 0.2]) put('pot', new THREE.CylinderGeometry(0.11, 0.14, 0.42, 8).translate(cx + px, R + 1.98, 0), M0);
    }
    // Sash windows: white frame, dark glass, glazing bars, stone-white sill.
    const winZ = (dir: 1 | -1, cx: number, cy: number, w = 0.98, h = 1.32): void => {
      const zf = dir * (D / 2);
      bx('white', w, h, 0.08, cx, cy, zf + dir * 0.02);
      bx('glass', w - 0.16, h - 0.16, 0.05, cx, cy, zf + dir * 0.05);
      bx('white', w - 0.16, 0.055, 0.06, cx, cy + 0.04, zf + dir * 0.065);
      bx('white', 0.05, h - 0.16, 0.06, cx, cy, zf + dir * 0.065);
      bx('white', w + 0.16, 0.07, 0.14, cx, cy - h / 2 - 0.04, zf + dir * 0.05);
    };
    const winX = (dir: 1 | -1, cz: number, cy: number, w: number, h: number): void => {
      const xf = dir * (W / 2);
      bx('white', 0.08, h, w, xf + dir * 0.02, cy, cz);
      bx('glass', 0.05, h - 0.16, w - 0.16, xf + dir * 0.05, cy, cz);
      bx('white', 0.06, 0.055, w - 0.16, xf + dir * 0.065, cy + 0.04, cz);
      bx('white', 0.06, h - 0.16, 0.05, xf + dir * 0.065, cy, cz);
      bx('white', 0.14, 0.07, w + 0.16, xf + dir * 0.05, cy - h / 2 - 0.04, cz);
    };
    const front = D / 2;
    const dx = -0.17 * W;
    const gy = 1.78; // ground floor window centre
    // Front door: white surround, painted plank door, stone step and a little gabled porch hood.
    bx('white', 1.14, 2.22, 0.09, dx, 0.35 + 1.1, front + 0.02);
    bx(hs.wall === 'brick' ? 'trim' : 'door', 0.94, 2.04, 0.08, dx, 0.35 + 1.02, front + 0.05);
    bx('stone', 1.5, 0.16, 0.55, dx, 0.08, front + 0.27);
    for (const s of [1, -1]) {
      const g = new THREE.BoxGeometry(1.72, 0.07, 0.68).rotateX(s * 0.55);
      g.translate(dx, 2.86, front + 0.06 + s * 0.28);
      put(roof, g, M0);
    }
    bx('white', 1.6, 0.09, 0.09, dx, 2.62, front + 0.62);
    for (const wx of [0.14 * W, 0.36 * W]) winZ(1, wx, gy);
    if (W >= 8.6) winZ(1, -0.4 * W, gy);
    if (S === 2) for (const wx of [-0.31 * W, 0, 0.31 * W]) winZ(1, wx, E - 1.25);
    for (const wx of [-0.26 * W, 0.26 * W]) winZ(-1, wx, gy);
    if (S === 2) for (const wx of [-0.24 * W, 0.24 * W]) winZ(-1, wx, E - 1.25);
    for (const sx of [1, -1] as const) {
      winX(sx, 0, gy, 0.95, 1.3);
      if (S === 2) winX(sx, 0, E - 1.25, 0.9, 1.22);
      winX(sx, 0, E + (S === 2 ? 0.6 : 0.65), 0.6, 0.78);
    }
    // Low clipped hedge of the front garden (photo foliage, same tile as the club hedges).
    bx('hedge', W * 0.74, 0.72, 0.5, 0, 0.36, front + 2.6);
  };
  for (const h of VILLAGE_HOUSES) cottage(h);

  // ---- Village church: stone nave with lancet windows, west tower, slate spire and cross ----
  {
    const hs = VILLAGE_CHURCH;
    const M0 = new THREE.Matrix4().makeRotationY(hs.yaw).setPosition(hs.x, 0, hs.z);
    const bx = (b: Bucket, w: number, h: number, d: number, x: number, y: number, z: number): void => {
      put(b, new THREE.BoxGeometry(w, h, d).translate(x, y, z), M0);
    };
    const NW = 8.6, NL = 15.5, Z0 = -13.5, Z1 = 2.0, ZC = (Z0 + Z1) / 2;
    const NE = 7.4, NR = 11.5, OV = 0.42;
    bx('stone', NW + 0.18, 0.6, NL + 0.18, 0, 0.3, ZC);
    bx('stone', NW, NE - 0.5, NL, 0, 0.5 + (NE - 0.5) / 2, ZC);
    put('stone', gableZ(Z0, -NW / 2, NW / 2, NE, NR - 0.03, -1), M0);
    put('stone', gableZ(Z1, -NW / 2, NW / 2, NE, NR - 0.03, 1), M0);
    const L = Math.hypot(NW / 2 + OV, NR - NE) + 0.14, ang = Math.atan2(NR - NE, NW / 2 + OV);
    for (const s of [1, -1]) {
      const g = new THREE.BoxGeometry(L, 0.17, NL + 0.5).rotateZ(-s * ang);
      g.translate((s * (NW / 2 + OV)) / 2, (NE + NR) / 2, ZC);
      put('slate', g, M0);
    }
    bx('slate', 0.32, 0.14, NL + 0.56, 0, NR + 0.08, ZC);
    // Buttresses and lancet windows along both sides of the nave.
    for (const s of [1, -1] as const) {
      for (const bz of [-12.2, -7.1, -1.9]) bx('stone', 0.34, 5.2, 0.62, s * (NW / 2 + 0.15), 2.6, bz);
      for (const wz of [-11.4, -8.4, -5.4, -2.4]) {
        bx('white', 0.08, 2.75, 1.0, s * (NW / 2 + 0.02), 4.0, wz);
        bx('glass', 0.06, 2.4, 0.68, s * (NW / 2 + 0.05), 4.0, wz);
        bx('stone', 0.16, 0.12, 1.16, s * (NW / 2 + 0.06), 2.56, wz);
      }
    }
    // West tower with belfry openings, string courses, slate spire and cross.
    const TW = 4.6, TH = 14.6, TZ = 5.0;
    bx('stone', TW + 0.26, 1.1, TW + 0.26, 0, 0.55, TZ);
    bx('stone', TW, TH, TW, 0, TH / 2, TZ);
    bx('white', TW + 0.16, 0.22, TW + 0.16, 0, 12.1, TZ);
    bx('white', TW + 0.34, 0.26, TW + 0.34, 0, TH - 0.06, TZ);
    for (const s of [1, -1] as const) {
      bx('white', 1.6, 2.2, 0.08, 0, TH - 1.9, TZ + s * (TW / 2 + 0.015));
      bx('glass', 1.3, 1.9, 0.06, 0, TH - 1.9, TZ + s * (TW / 2 + 0.045));
      bx('white', 0.08, 2.2, 1.6, s * (TW / 2 + 0.015), TH - 1.9, TZ);
      bx('glass', 0.06, 1.9, 1.3, s * (TW / 2 + 0.045), TH - 1.9, TZ);
    }
    const cap = new THREE.ConeGeometry((TW + 0.55) * Math.SQRT1_2, 6.6, 4, 1).rotateY(Math.PI / 4).translate(0, TH + 3.3, TZ);
    put('slate', cap, M0);
    bx('white', 0.1, 1.7, 0.1, 0, TH + 6.6 + 0.85, TZ);
    bx('white', 0.62, 0.1, 0.1, 0, TH + 6.6 + 1.1, TZ);
    // West door with stone surround and a round window above it.
    bx('white', 2.0, 3.2, 0.1, 0, 1.75, TZ + TW / 2 + 0.02);
    bx('door', 1.6, 2.85, 0.1, 0, 1.62, TZ + TW / 2 + 0.06);
    bx('stone', 2.4, 0.2, 0.7, 0, 0.1, TZ + TW / 2 + 0.32);
    bx('white', 1.42, 1.42, 0.08, 0, 6.2, TZ + TW / 2 + 0.02);
    bx('glass', 1.14, 1.14, 0.06, 0, 6.2, TZ + TW / 2 + 0.05);
  }

  // ---- Lanes: a curved ribbon along the main lane, the driveway to the club house and the back ring ----
  const laneGeos: THREE.BufferGeometry[] = [];
  const quad = (a: [number, number], b: [number, number], c: [number, number], d: [number, number], y: number): void => {
    // four corners round the strip; winding is fixed below so the face always looks up (+y)
    const P6 = [a, d, c, a, c, b].flatMap((p) => [p[0], y, p[1]]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P6), 3));
    g.computeVertexNormals();
    const n = g.attributes.normal as THREE.BufferAttribute;
    if (n.getY(0) < 0) {
      // flip each triangle (swap its 2nd and 3rd vertex)
      const pos = g.attributes.position as THREE.BufferAttribute;
      for (let t = 0; t < 6; t += 3) {
        const x = pos.getX(t + 1), yy = pos.getY(t + 1), z = pos.getZ(t + 1);
        pos.setXYZ(t + 1, pos.getX(t + 2), pos.getY(t + 2), pos.getZ(t + 2));
        pos.setXYZ(t + 2, x, yy, z);
      }
      g.computeVertexNormals();
    }
    laneGeos.push(g);
  };
  const arc = (r: number, a0: number, a1: number, hw: number, n = 44): void => {
    for (let i = 0; i < n; i++) {
      const t0 = a0 + ((a1 - a0) * i) / n;
      const t1 = a0 + ((a1 - a0) * (i + 1)) / n;
      const P = (rr: number, t: number): [number, number] => [Math.cos(t) * rr, Math.sin(t) * rr];
      quad(P(r - hw, t0), P(r - hw, t1), P(r + hw, t1), P(r + hw, t0), 0.035);
    }
  };
  arc(LANE_R, -1.12, 1.12, LANE_WIDTH / 2);
  arc(114, 1.5, 4.8, LANE_WIDTH / 2);
  // Driveway from the lane to the club house forecourt (along z = 4.2).
  const dz = 4.2, dw = 1.8, dx0 = 36, dx1 = 109;
  quad([dx0, dz - dw], [dx1, dz - dw], [dx1, dz + dw], [dx0, dz + dw], 0.03);
  // A short path from the main lane to the church door.
  {
    const az = -0.17;
    const p = (r: number, da: number): [number, number] => [Math.cos(az + da) * r, Math.sin(az + da) * r];
    quad(p(LANE_R - 2.2, -0.045), p(99, -0.045), p(99, 0.045), p(LANE_R - 2.2, 0.045), 0.028);
  }
  const laneGeo = mergeGeometries(laneGeos);
  for (const g of laneGeos) g.dispose();
  if (laneGeo) {
    const pos = laneGeo.attributes.position as THREE.BufferAttribute;
    laneGeo.setAttribute('uv', new THREE.BufferAttribute(boxUV(pos.array as Float32Array, TILES.lane), 2));
    buckets.lane.push(laneGeo);
  }

  // ---- One mesh per material ----
  const mats: Record<Bucket, THREE.Material> = {
    render: pbrMaterial(lib, 'plaster', { color: 0xfbf0d8, roughness: 0.92, gain: 1.22, side: THREE.DoubleSide, normal: 1.2 }),
    brick: pbrMaterial(lib, 'brick', { color: 0xf2d4ba, roughness: 0.92, gain: 1.18, side: THREE.DoubleSide }),
    stone: pbrMaterial(lib, 'stone', { color: 0xf2e8cf, roughness: 0.9, gain: 1.16, side: THREE.DoubleSide, normal: 1.1 }),
    slate: pbrMaterial(lib, 'slate', { color: 0xaab4c2, roughness: 0.9, gain: 1.0, normal: 1.25 }),
    tile: pbrMaterial(lib, 'slate', { color: 0xc08c68, roughness: 0.9, gain: 1.08, normal: 1.25, side: THREE.DoubleSide }),
    white: pbrMaterial(lib, 'planks', { color: 0xfbf8f0, roughness: 0.86 }),
    trim: pbrMaterial(lib, 'planks', { color: 0x365c49, roughness: 0.82, gain: 1.3 }),
    door: pbrMaterial(lib, 'planks', { color: 0x8f4034, roughness: 0.82, gain: 1.3 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x263744, roughness: 0.16, metalness: 0.1, envMapIntensity: 1.3 }),
    pot: new THREE.MeshStandardMaterial({ color: 0xb06a4e, roughness: 0.85 }),
    hedge: new THREE.MeshStandardMaterial({ map: hedgeMap, normalMap: hedgeNormal, color: hedgeMap ? 0xffffff : 0x3f6f44, roughness: 0.92, metalness: 0 }),
    lane: pbrMaterial(lib, 'concrete', { color: 0xcfc6b4, roughness: 0.95, gain: 0.98 }),
  };
  // The replay camera looks at the shaded sides of most cottages: a little more ambient keeps their photo colours.
  for (const k of ['render', 'brick', 'stone', 'white'] as const) (mats[k] as THREE.MeshStandardMaterial).envMapIntensity = 1.45;
  const village = new THREE.Group();
  village.name = 'village';
  for (const bucket of Object.keys(buckets) as Bucket[]) {
    const list = buckets[bucket];
    if (list.length === 0) continue;
    const merged = mergeGeometries(list);
    for (const g of list) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mats[bucket]);
    mesh.name = `village-${bucket}`;
    mesh.castShadow = bucket === 'slate' || bucket === 'tile';
    mesh.receiveShadow = true;
    village.add(mesh);
  }
  group.add(village);
}

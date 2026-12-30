// Hand-built tennis net (27/12 notte): knotted square mesh like the reference photo (round black cords, a knot bead
// on every crossing, slightly irregular cells), white stitched tape, black centre strap, round wooden posts on steel
// feet. Geometry + materials only; src/render/net.ts puts the pieces on court and bends them on hits (netMotion.ts).
import * as THREE from 'three';
import { COURT, NET_SPEC, NET_LOOK } from '../config.ts';
import { tapeTexture, veilTexture, woodTexture } from './netTex.ts';
import { applyPropWind, netWindGlsl } from './windProps.ts';

export const Z_POST = COURT.doublesWidth / 2 + COURT.netPostOffset; // 6.399 m: the posts
export const NET_BOTTOM = 0.03; // bottom cord just above the court
export const TAPE_H = NET_SPEC.bandHeight; // 5.5 cm white tape
export const VEIL_TILE = NET_LOOK.cell * 5; // metres covered by one veil texture tile (5 squares)

/** Height of the tape bottom (top of the net mesh) at lateral z: parabolic from the posts to the centre. */
export const cordY = (z: number): number => COURT.netCentre + (COURT.netPost - COURT.netCentre) * (z / Z_POST) ** 2;

/** Geometry accumulator: positions, normals, uvs, indexed triangles. */
class Geo {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  idx: number[] = [];
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u = 0, v = 0): number {
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.uv.push(u, v);
    return this.pos.length / 3 - 1;
  }
  tri(a: number, b: number, c: number): void {
    this.idx.push(a, b, c);
  }
  quad(a: number, b: number, c: number, d: number): void {
    this.idx.push(a, b, c, a, c, d);
  }
  geometry(withUv = false): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    if (withUv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

const SIDES = 4; // 4-face cord: two faces catch the light, so the cord reads as round

/** Cord along `pts` ([y, z] pairs): ring in x-z for a vertical cord (axis 'y'), in x-y for a horizontal one (axis 'z'). */
function tube(g: Geo, pts: number[][], r: number, axis: 'y' | 'z'): void {
  const rings: number[] = [];
  for (const [y, z] of pts) {
    const start = g.pos.length / 3;
    for (let k = 0; k < SIDES; k++) {
      const a = (k * Math.PI * 2) / SIDES, c = Math.cos(a), s = Math.sin(a);
      if (axis === 'y') g.vert(r * c, y!, z! + r * s, c, 0, s);
      else g.vert(r * c, y! + r * s, z!, c, s, 0);
    }
    rings.push(start);
  }
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let k = 0; k < SIDES; k++) {
      g.quad(rings[i]! + k, rings[i]! + ((k + 1) % SIDES), rings[i + 1]! + ((k + 1) % SIDES), rings[i + 1]! + k);
    }
  }
}

/** Knot at a crossing: diamond bead squashed across the net (6 vertices, 8 triangles) wrapped around both cords. */
function knot(g: Geo, y: number, z: number): void {
  const rk = NET_LOOK.knotR, ak = NET_LOOK.knotX;
  const L = g.vert(-ak, y, z, -1, 0, 0), R = g.vert(ak, y, z, 1, 0, 0);
  const U = g.vert(0, y + rk, z, 0, 1, 0), D = g.vert(0, y - rk, z, 0, -1, 0);
  const F = g.vert(0, y, z + rk, 0, 0, 1), B = g.vert(0, y, z - rk, 0, 0, -1);
  g.tri(L, F, U); g.tri(L, D, F); g.tri(L, B, D); g.tri(L, U, B);
  g.tri(R, U, F); g.tri(R, F, D); g.tri(R, D, B); g.tri(R, B, U);
}

/** Rows and columns of the knotted square mesh, with slightly irregular cells like a real hung net. */
function buildCords(): THREE.BufferGeometry {
  const g = new Geo();
  const cell = NET_LOOK.cell;
  const cols = Math.round((2 * Z_POST) / cell);
  const rows = Math.round(((COURT.netCentre + COURT.netPost) / 2 - NET_BOTTOM) / cell);
  // Height of row r at z: rows follow the sag of the tape, with a tiny wave so the mesh is not CAD-straight.
  const rowY = (r: number, z: number): number =>
    NET_BOTTOM + (cordY(z) - NET_BOTTOM) * (r / rows) + 0.0007 * Math.sin(z * 15.1 + r * 1.9);
  // Vertical cord k wobbles a little in z from row to row: the cells are not perfect squares, like a real net.
  const colZ = (k: number, r: number): number =>
    -Z_POST + (2 * Z_POST * k) / cols + 0.0019 * Math.sin(r * 2.15 + k * 1.618);
  const hs = NET_LOOK.hSeg;
  for (let r = 0; r <= rows; r++) {
    const pts: number[][] = [];
    for (let i = 0; i <= hs; i++) {
      const z = -Z_POST + (2 * Z_POST * i) / hs;
      pts.push([rowY(r, z), z]);
    }
    tube(g, pts, NET_LOOK.cordR, 'z');
  }
  // Columns: rings only at the crossings (the dent varies over ~0.6 m, so linear between knots is smooth enough).
  for (let k = 0; k <= cols; k++) {
    const pts: number[][] = [];
    for (let r = 0; r <= rows; r++) {
      const z = colZ(k, r);
      pts.push([rowY(r, z), z]);
    }
    tube(g, pts, NET_LOOK.cordR, 'y');
    for (let r = 0; r <= rows; r++) {
      const z = colZ(k, r);
      knot(g, rowY(r, z), z);
    }
  }
  return g.geometry();
}

/** White top tape: rounded band (16-point profile), u along z, v across the band height (stitch rows on the flats). */
function buildTape(): { geo: THREE.BufferGeometry; material: THREE.MeshStandardMaterial } {
  const g = new Geo();
  const hx = NET_LOOK.tapeHX, H = TAPE_H / 2, rc = 0.006;
  const prof: { x: number; y: number; nx: number; ny: number }[] = [];
  const arcs = [[hx - rc, -H + rc, -Math.PI / 2], [hx - rc, H - rc, 0], [-(hx - rc), H - rc, Math.PI / 2], [-(hx - rc), -H + rc, Math.PI]];
  for (const [cx, cy, a0] of arcs) {
    for (let k = 0; k <= 3; k++) {
      const a = a0! + (k * Math.PI) / 6;
      prof.push({ x: cx! + rc * Math.cos(a), y: cy! + rc * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) });
    }
  }
  const P = prof.length, seg = 72;
  for (let i = 0; i <= seg; i++) {
    const z = -Z_POST + (2 * Z_POST * i) / seg;
    const cy = cordY(z) + H;
    for (const p of prof) g.vert(p.x, cy + p.y, z, p.nx, p.ny, 0, z / NET_LOOK.tapeTile, (p.y + H) / TAPE_H);
  }
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < P; j++) g.quad(i * P + j, i * P + ((j + 1) % P), (i + 1) * P + ((j + 1) % P), (i + 1) * P + j);
  }
  const material = new THREE.MeshStandardMaterial({ map: tapeTexture(), roughness: 0.74, metalness: 0, side: THREE.DoubleSide });
  return { geo: g.geometry(true), material };
}

/** Black centre strap: flat webbing with rounded edges, from near the ground up to the tape bottom (it bends). */
function buildStrap(): THREE.BufferGeometry {
  const g = new Geo();
  const hx = 0.0035, hz = 0.025, s = 0.66;
  const prof: [number, number][] = [[hx, hz * s], [hx * s, hz], [-hx * s, hz], [-hx, hz * s], [-hx, -hz * s], [-hx * s, -hz], [hx * s, -hz], [hx, -hz * s]];
  const top = cordY(0) + 0.004, n = 22, P = prof.length;
  for (let i = 0; i <= n; i++) {
    const y = 0.02 + ((top - 0.02) * i) / n;
    for (const [px, pz] of prof) {
      const nl = Math.hypot(px / hx, pz / hz);
      g.vert(px, y, pz, px / hx / nl, 0, pz / hz / nl);
    }
  }
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < P; k++) g.quad(i * P + k, i * P + ((k + 1) % P), (i + 1) * P + ((k + 1) % P), (i + 1) * P + k);
  }
  return g.geometry();
}

/** Far net-cloth veil: tiled alpha texture that fades in beyond ~8 m (the thin cords would alias from the TV camera). */
function buildVeil(): THREE.BufferGeometry {
  const g = new Geo();
  const rows = 8, hs = 56;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < hs; i++) {
      const zA = -Z_POST + (2 * Z_POST * i) / hs, zB = -Z_POST + (2 * Z_POST * (i + 1)) / hs;
      const yA0 = NET_BOTTOM + ((cordY(zA) - NET_BOTTOM) * r) / rows, yA1 = NET_BOTTOM + ((cordY(zA) - NET_BOTTOM) * (r + 1)) / rows;
      const yB0 = NET_BOTTOM + ((cordY(zB) - NET_BOTTOM) * r) / rows, yB1 = NET_BOTTOM + ((cordY(zB) - NET_BOTTOM) * (r + 1)) / rows;
      const k = ((cordY(zA) + cordY(zB)) / 2 - NET_BOTTOM) / VEIL_TILE;
      const uA = zA / VEIL_TILE, uB = zB / VEIL_TILE;
      const a = g.vert(0, yA0, zA, 1, 0, 0, uA, (k * r) / rows);
      const b = g.vert(0, yB0, zB, 1, 0, 0, uB, (k * r) / rows);
      const c = g.vert(0, yB1, zB, 1, 0, 0, uB, (k * (r + 1)) / rows);
      const d = g.vert(0, yA1, zA, 1, 0, 0, uA, (k * (r + 1)) / rows);
      g.quad(a, b, c, d);
    }
  }
  return g.geometry(true);
}

/** Round wooden post on a steel foot (plate + collar); the pivot sits at the foot so a hit tilts the wood. */
function buildPosts(): { z: number; pivot: THREE.Group; foot: THREE.Group }[] {
  const R = NET_LOOK.postR, TOP = NET_LOOK.postTop;
  const prof: THREE.Vector2[] = [new THREE.Vector2(R, 0), new THREE.Vector2(R, TOP - 0.05)];
  for (let k = 1; k <= 5; k++) {
    const a = (k / 5) * (Math.PI / 2);
    prof.push(new THREE.Vector2(R * Math.cos(a), TOP - 0.05 + 0.05 * Math.sin(a)));
  }
  const woodGeo = new THREE.LatheGeometry(prof, 20);
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.56, metalness: 0 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x9298a0, roughness: 0.42, metalness: 0.55 });
  const plateGeo = new THREE.BoxGeometry(NET_LOOK.footW, 0.032, 0.24);
  const collarGeo = new THREE.CylinderGeometry(0.073, 0.084, 0.14, 18);
  const out: { z: number; pivot: THREE.Group; foot: THREE.Group }[] = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0, side * Z_POST);
    const wood = new THREE.Mesh(woodGeo, woodMat);
    wood.castShadow = true;
    wood.receiveShadow = true;
    pivot.add(wood);
    const foot = new THREE.Group();
    foot.position.set(0, 0, side * Z_POST);
    const plate = new THREE.Mesh(plateGeo, steel);
    plate.position.y = 0.016;
    const collar = new THREE.Mesh(collarGeo, steel);
    collar.position.y = 0.095;
    for (const m of [plate, collar]) {
      m.castShadow = true;
      m.receiveShadow = true;
      foot.add(m);
    }
    out.push({ z: side * Z_POST, pivot, foot });
  }
  return out;
}

export type SoftPiece = { mesh: THREE.Mesh; rest: Float32Array };
export type NetPieces = {
  soft: SoftPiece[];
  cords: THREE.Mesh;
  posts: { z: number; pivot: THREE.Group; foot: THREE.Group }[];
  veil: THREE.Mesh;
  veilMat: THREE.MeshBasicMaterial;
  center: THREE.Vector3;
};

function softPiece(geo: THREE.BufferGeometry, mat: THREE.Material, name: string): SoftPiece {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, rest: (pos.array as Float32Array).slice() };
}

export function buildNetPieces(): NetPieces {
  const cordMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.8, metalness: 0.02, side: THREE.DoubleSide });
  const cords = softPiece(buildCords(), cordMat, 'netCords');
  const tape = buildTape();
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x131518, roughness: 0.82, side: THREE.DoubleSide });
  const sleeveGeo = new THREE.BoxGeometry(0.036, TAPE_H + 0.028, 0.058).translate(0, cordY(0) + TAPE_H / 2 + 0.004, 0);
  const veilMat = new THREE.MeshBasicMaterial({ map: veilTexture(5), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  // V5: tiny wind shiver (at most 2.5 mm, graphic only: the simulation never sees it); the top tape moves most.
  const netWind = netWindGlsl();
  // V5: net shiver (2.5 mm) on the visible cloth parts; the far veil (a few pixels at 8+ m) stays unpatched.
  for (const m of [cordMat, tape.material, strapMat]) applyPropWind(m, 'net', netWind);
  const veil = softPiece(buildVeil(), veilMat, 'netVeil');
  veil.mesh.renderOrder = 2;
  veil.mesh.visible = false;
  return {
    soft: [cords, softPiece(tape.geo, tape.material, 'netTape'), softPiece(buildStrap(), strapMat, 'netStrap'), softPiece(sleeveGeo, strapMat, 'netSleeve')],
    cords: cords.mesh,
    posts: buildPosts(),
    veil: veil.mesh,
    veilMat,
    center: new THREE.Vector3(0, 0.6, 0),
  };
}

// Tennis net. 27/12: the real asset takes over — public/models/net/tennis-net.glb is the charcoal thread lattice of
// Grab3D "Tennis Court" (CC0, see assets/CREDITS.md), reshaped to the game net frame (bottom cord at 3 cm, top inside
// the tape: 0.914 m centre, 1.07 m posts; x thickness, y up, z lateral). The white tape, the centre strap and the posts
// stay as before (built here, they read clearly from the TV camera and are separate pieces). The code-built bold net
// grid stays as fallback until the file loads or with ?rete=codice. Everything bends on hits with the netMotion offsets.
// From far away (TV camera) the thin threads would alias into broken dashes: a tiled net-cloth veil (alpha texture) fades
// in beyond ~8 m and the lattice hides under it; close up the veil is off and the real threads show.
import * as THREE from 'three';
import { COURT, NET_SPEC } from '../config.ts';
import { bakedGeometry, gltfLoader } from './gltf.ts';
import {
  ballPocketX, makeImpulse, netOffset, postTilt, stepImpulses,
  type NetHitInfo, type NetImpulse, type NetOffset,
} from './netMotion.ts';

const Z_POST = COURT.doublesWidth / 2 + COURT.netPostOffset; // 6.399 m: posts at z = +/- Z_POST
const BOTTOM = 0.03; // bottom cord just above the court
const ROWS = 12; // gaps between the horizontal cords (code fallback)
const COL_STEP = 0.07; // lateral spacing of the vertical cords (code fallback)
const H_SEG = 56; // segments along a horizontal cord (shape of the dent)
const V_SEG = 7; // segments along a vertical cord
const CORD = 0.0075; // half side of a cord: 1.5 cm square, bold
const TAPE = NET_SPEC.bandHeight; // 5.5 cm white tape
const TAPE_HX = 0.013; // half thickness of the tape
const TAPE_SEG = 80;
const POST_R = 0.05;
const VEIL_ROWS = 8; // rows of the far net-cloth veil
const VEIL_TILE = 0.36; // metres covered by one veil texture tile (8 squares of 4.5 cm)
const VEIL_FAR_IN = 8; // camera distance where the veil starts to fade in (m)
const VEIL_FAR_FULL = 14; // camera distance where the veil is full and the thin threads hide (m)

/** Height of the tape bottom (top of the net mesh) at lateral z: parabolic from the posts to the centre. */
const cordY = (z: number): number => COURT.netCentre + (COURT.netPost - COURT.netCentre) * (z / Z_POST) ** 2;

/** Collects quads with flat normals into one BufferGeometry (one draw call per piece). */
class Builder {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  idx: number[] = [];
  quad(a: number[], b: number[], c: number[], d: number[], n: number[], uvs?: number[][]): void {
    const i = this.pos.length / 3;
    for (const p of [a, b, c, d]) {
      this.pos.push(p[0]!, p[1]!, p[2]!);
      this.nor.push(n[0]!, n[1]!, n[2]!);
    }
    if (uvs) for (const t of uvs) this.uv.push(t[0]!, t[1]!);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    if (this.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    return g;
  }
}

/** Square-section cord between two points of a horizontal row. */
function hCord(b: Builder, zA: number, yA: number, zB: number, yB: number, hw: number, hx: number): void {
  b.quad([-hx, yA + hw, zA], [hx, yA + hw, zA], [hx, yB + hw, zB], [-hx, yB + hw, zB], [0, 1, 0]);
  b.quad([-hx, yA - hw, zA], [-hx, yB - hw, zB], [hx, yB - hw, zB], [hx, yA - hw, zA], [0, -1, 0]);
  b.quad([hx, yA - hw, zA], [hx, yB - hw, zB], [hx, yB + hw, zB], [hx, yA + hw, zA], [1, 0, 0]);
  b.quad([-hx, yA - hw, zA], [-hx, yA + hw, zA], [-hx, yB + hw, zB], [-hx, yB - hw, zB], [-1, 0, 0]);
}

/** Square-section cord between two heights of a vertical column. */
function vCord(b: Builder, z: number, yA: number, yB: number, hw: number, hx: number): void {
  b.quad([hx, yA, z - hw], [hx, yB, z - hw], [hx, yB, z + hw], [hx, yA, z + hw], [1, 0, 0]);
  b.quad([-hx, yA, z - hw], [-hx, yA, z + hw], [-hx, yB, z + hw], [-hx, yB, z - hw], [-1, 0, 0]);
  b.quad([-hx, yA, z + hw], [hx, yA, z + hw], [hx, yB, z + hw], [-hx, yB, z + hw], [0, 0, 1]);
  b.quad([-hx, yA, z - hw], [-hx, yB, z - hw], [hx, yB, z - hw], [hx, yA, z - hw], [0, 0, -1]);
}

function buildNet(): THREE.BufferGeometry {
  const b = new Builder();
  for (let r = 0; r <= ROWS; r++) {
    const f = r / ROWS;
    for (let i = 0; i < H_SEG; i++) {
      const zA = -Z_POST + (2 * Z_POST * i) / H_SEG;
      const zB = -Z_POST + (2 * Z_POST * (i + 1)) / H_SEG;
      const yA = BOTTOM + (cordY(zA) - BOTTOM) * f;
      const yB = BOTTOM + (cordY(zB) - BOTTOM) * f;
      hCord(b, zA, yA, zB, yB, CORD, CORD);
    }
  }
  const cols = Math.round((2 * Z_POST) / COL_STEP);
  for (let k = 0; k <= cols; k++) {
    const z = -Z_POST + (2 * Z_POST * k) / cols;
    const top = cordY(z);
    for (let s = 0; s < V_SEG; s++) {
      const yA = BOTTOM + ((top - BOTTOM) * s) / V_SEG;
      const yB = BOTTOM + ((top - BOTTOM) * (s + 1)) / V_SEG;
      vCord(b, z, yA, yB, CORD, CORD);
    }
  }
  return b.geometry();
}

function buildTape(): THREE.BufferGeometry {
  const b = new Builder();
  const hx = TAPE_HX;
  for (let i = 0; i < TAPE_SEG; i++) {
    const zA = -Z_POST + (2 * Z_POST * i) / TAPE_SEG;
    const zB = -Z_POST + (2 * Z_POST * (i + 1)) / TAPE_SEG;
    const bA = cordY(zA), bB = cordY(zB);
    const tA = bA + TAPE, tB = bB + TAPE;
    b.quad([-hx, bA, zA], [-hx, bB, zB], [-hx, tB, zB], [-hx, tA, zA], [-1, 0, 0]);
    b.quad([hx, bA, zA], [hx, tA, zA], [hx, tB, zB], [hx, bB, zB], [1, 0, 0]);
    b.quad([-hx, tA, zA], [hx, tA, zA], [hx, tB, zB], [-hx, tB, zB], [0, 1, 0]);
    b.quad([-hx, bA, zA], [-hx, bB, zB], [hx, bB, zB], [hx, bA, zA], [0, -1, 0]);
  }
  return b.geometry();
}

/** Far net-cloth veil: 8 x 8 squares of thin dark cords per tile, alpha texture (mipmapped, repeats). */
function veilTexture(): THREE.CanvasTexture {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, S, S);
  const step = S / 8; // 16 px = one 4.5 cm square
  g.strokeStyle = 'rgba(10, 12, 16, 1)';
  g.lineWidth = 3.6; // reads as a dark fine mesh after mip averaging, like a real net on TV
  for (let i = 0; i <= 8; i++) {
    const p = i === 8 ? S - 1.2 : i * step;
    g.beginPath(); g.moveTo(p, 0); g.lineTo(p, S); g.stroke();
    g.beginPath(); g.moveTo(0, p); g.lineTo(S, p); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildVeil(): THREE.BufferGeometry {
  const b = new Builder();
  for (let r = 0; r < VEIL_ROWS; r++) {
    for (let i = 0; i < H_SEG; i++) {
      const zA = -Z_POST + (2 * Z_POST * i) / H_SEG;
      const zB = -Z_POST + (2 * Z_POST * (i + 1)) / H_SEG;
      const yA0 = BOTTOM + ((cordY(zA) - BOTTOM) * r) / VEIL_ROWS;
      const yA1 = BOTTOM + ((cordY(zA) - BOTTOM) * (r + 1)) / VEIL_ROWS;
      const yB0 = BOTTOM + ((cordY(zB) - BOTTOM) * r) / VEIL_ROWS;
      const yB1 = BOTTOM + ((cordY(zB) - BOTTOM) * (r + 1)) / VEIL_ROWS;
      const uA = zA / VEIL_TILE, uB = zB / VEIL_TILE;
      const yTop = (cordY(zA) + cordY(zB)) / 2;
      const k = (yTop - BOTTOM) / VEIL_TILE;
      const v0 = (k * r) / VEIL_ROWS;
      const v1 = (k * (r + 1)) / VEIL_ROWS;
      b.quad([0, yA0, zA], [0, yB0, zB], [0, yB1, zB], [0, yA1, zA], [1, 0, 0], [[uA, v0], [uB, v0], [uB, v1], [uA, v1]]);
    }
  }
  return b.geometry();
}

export type NetView = {
  group: THREE.Group;
  /** Start the wobble of a net, tape or post contact (see match.netPing). */
  hit(hit: NetHitInfo): void;
  /** Advance the wobble by dt seconds; restores the resting shape when everything has settled. `camera` drives the far veil fade. */
  update(dt: number, camera?: THREE.Camera): void;
  /** Shift along x for the ball while it presses into the net pocket (0 otherwise). */
  ballOffsetX(y: number, z: number): number;
  /** Which mesh is on court right now: the imported lattice or the code fallback (until the file has loaded). */
  readonly source: 'tennis-net.glb' | 'code';
};

const NET_URL = `${import.meta.env.BASE_URL}models/net/tennis-net.glb`;

/** Loads public/models/net/tennis-net.glb (charcoal thread lattice) and swaps it in place of the code net grid. */
async function loadNetAsset(group: THREE.Group, codeNet: THREE.Mesh): Promise<THREE.BufferAttribute | null> {
  try {
    // ?rete=codice keeps the old code-built net: before/after checks and an emergency fallback.
    if (new URLSearchParams(location.search).get('rete') === 'codice') return null;
    const g = await gltfLoader().loadAsync(NET_URL);
    g.scene.updateMatrixWorld(true);
    let src: THREE.Mesh | null = null;
    g.scene.traverse((n) => {
      const m = n as THREE.Mesh;
      if (m.isMesh && !src) src = m;
    });
    if (!src) return null;
    const s = src as THREE.Mesh;
    const mesh = new THREE.Mesh(bakedGeometry(s.geometry, s.matrixWorld), s.material);
    mesh.name = 'netThreads';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.remove(codeNet);
    group.add(mesh);
    return mesh.geometry.attributes.position as THREE.BufferAttribute;
  } catch {
    return null;
  }
}

export function createNet(): NetView {
  const group = new THREE.Group();
  group.name = 'net';

  // ---- Code fallback grid (hidden once the imported lattice has loaded) ----
  const netGeo = buildNet();
  const netPos = netGeo.attributes.position as THREE.BufferAttribute;
  const netMesh = new THREE.Mesh(netGeo, new THREE.MeshStandardMaterial({ color: 0x24282c, roughness: 0.82, metalness: 0, side: THREE.DoubleSide }));
  netMesh.name = 'netMesh';
  netMesh.castShadow = true;
  netMesh.receiveShadow = true;
  group.add(netMesh);

  // ---- White tape (always built here: clear from the TV camera) ----
  const tapeGeo = buildTape();
  const tapePos = tapeGeo.attributes.position as THREE.BufferAttribute;
  const tapeMesh = new THREE.Mesh(tapeGeo, new THREE.MeshStandardMaterial({ color: 0xf2f4f0, roughness: 0.7, metalness: 0, side: THREE.DoubleSide }));
  tapeMesh.castShadow = true;
  group.add(tapeMesh);

  // ---- Far veil: tiled net cloth that replaces the aliasing threads from a distance ----
  const veilGeo = buildVeil();
  const veilPos = veilGeo.attributes.position as THREE.BufferAttribute;
  const veilMat = new THREE.MeshBasicMaterial({ map: veilTexture(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const veil = new THREE.Mesh(veilGeo, veilMat);
  veil.name = 'netVeil';
  veil.visible = false;
  veil.renderOrder = 2;
  group.add(veil);

  // Centre strap: from the ground, over the tape, a little tab above it.
  const strapTop = cordY(0) + TAPE + 0.035;
  const strap = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, strapTop - 0.02, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xeef0ec, roughness: 0.7 }),
  );
  strap.position.set(0, (strapTop + 0.02) / 2, 0);
  strap.castShadow = true;
  group.add(strap);

  // Posts: pivot at the foot so a hit can tilt them.
  const postMat = new THREE.MeshStandardMaterial({ color: 0xe8ecef, roughness: 0.5, metalness: 0.2 });
  const postGeo = new THREE.CylinderGeometry(POST_R, POST_R, COURT.netPost, 14);
  postGeo.translate(0, COURT.netPost / 2, 0);
  const posts: { z: number; pivot: THREE.Group }[] = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0, side * Z_POST);
    const post = new THREE.Mesh(postGeo, postMat);
    post.castShadow = true;
    pivot.add(post);
    group.add(pivot);
    posts.push({ z: side * Z_POST, pivot });
  }

  const netRest = (netPos.array as Float32Array).slice();
  const tapeRest = (tapePos.array as Float32Array).slice();
  const veilRest = (veilPos.array as Float32Array).slice();
  let imps: NetImpulse[] = [];
  let deformed = false;
  const off: NetOffset = { dx: 0, dy: 0 };

  // Imported lattice: swapped in when the file is ready; bends with the same offsets.
  let assetPos: THREE.BufferAttribute | null = null;
  let assetRest: Float32Array | null = null;
  let assetMesh: THREE.Mesh | null = null;

  const writeTape = (): void => {
    const a = tapePos.array as Float32Array;
    for (let i = 0; i < tapePos.count; i++) {
      const o = i * 3;
      const z = tapeRest[o + 2]!;
      const top = cordY(z);
      netOffset(imps, z, top, top, off);
      a[o] = tapeRest[o]! + off.dx;
      a[o + 1] = tapeRest[o + 1]! + off.dy;
    }
    tapePos.needsUpdate = true;
  };
  const bend = (pos: THREE.BufferAttribute, rest: Float32Array): void => {
    const a = pos.array as Float32Array;
    for (let i = 0; i < pos.count; i++) {
      const o = i * 3;
      const y = rest[o + 1]!;
      const z = rest[o + 2]!;
      const top = cordY(z);
      netOffset(imps, z, y > top ? top : y, top, off);
      a[o] = rest[o]! + off.dx;
      a[o + 1] = y + off.dy;
    }
    pos.needsUpdate = true;
  };
  const restore = (): void => {
    if (assetPos && assetRest) {
      (assetPos.array as Float32Array).set(assetRest);
      assetPos.needsUpdate = true;
    } else {
      (netPos.array as Float32Array).set(netRest);
      netPos.needsUpdate = true;
      for (const p of posts) p.pivot.rotation.z = 0;
    }
    (tapePos.array as Float32Array).set(tapeRest);
    tapePos.needsUpdate = true;
    (veilPos.array as Float32Array).set(veilRest);
    veilPos.needsUpdate = true;
    deformed = false;
  };

  void loadNetAsset(group, netMesh).then((pos) => {
    if (!pos) return;
    assetPos = pos;
    assetRest = (pos.array as Float32Array).slice();
    assetMesh = group.getObjectByName('netThreads') as THREE.Mesh | null;
    deformed = false;
  });

  const center = new THREE.Vector3(0, 0.6, 0);
  return {
    group,
    get source() {
      return assetPos ? 'tennis-net.glb' : 'code';
    },
    hit(hit) {
      imps.push(makeImpulse(hit));
      if (imps.length > 4) imps = imps.slice(-4);
    },
    update(dt, camera) {
      // Far fade: beyond ~8 m the tiled veil fades in; at 14 m it is full and the thin threads hide (no aliasing dashes).
      let far = 0;
      if (assetPos && camera) far = Math.min(1, Math.max(0, (camera.position.distanceTo(center) - VEIL_FAR_IN) / (VEIL_FAR_FULL - VEIL_FAR_IN)));
      veil.visible = far > 0.02;
      veilMat.opacity = far;
      if (assetMesh) assetMesh.visible = far < 0.98;
      if (imps.length === 0) {
        if (deformed) restore();
        return;
      }
      imps = stepImpulses(imps, dt);
      if (imps.length === 0) {
        restore();
        return;
      }
      if (assetPos && assetRest) bend(assetPos, assetRest);
      else {
        bend(netPos, netRest);
        for (const p of posts) p.pivot.rotation.z = postTilt(imps, p.z);
      }
      writeTape();
      if (veil.visible) bend(veilPos, veilRest);
      deformed = true;
    },
    ballOffsetX(y, z) {
      return imps.length === 0 ? 0 : ballPocketX(imps, z, y);
    },
  };
}

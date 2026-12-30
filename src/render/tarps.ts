// Windscreen tarpaulins (teloni) round the open-air courts (A6, Tappa 2): a 1.15 m fabric screen on thin steel
// posts, COURT.tarpGap inside the front wall of the stands, following the bowl plan (oval, octagon, rectangle).
// Tappa 10 (owner: the old tarps read as blurry green stripes up close): the cloth is now a real photographed
// canvas weave — ambientCG Fabric030, CC0 (colour 1024 px, normal and roughness 512 px, WebP) — tinted to each
// venue's colour and lit with a physical cloth sheen. Folds, drapes, the sag between the posts, the pinches where
// the zip ties hold the cloth and the gathered hem are real geometry on a dense mesh; no procedural stripe normal.
// The posts and the top rail are brushed steel with anisotropy. No tarpaulins in the indoor hall.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COURT } from '../config.ts';
import type { SurfaceName } from '../sim/ball.ts';
import { loop, type E } from './bowlPlan.ts';
import { venueFor } from './venues/index.ts';
import { loadPbrKinds, PBR_TILES, TARP_KINDS } from './pbr.ts';
import { applyPropWind, tarpWindGlsl } from './windProps.ts';

const TARP_HEIGHT = 1.15; // m
const POST_EVERY = 3.2; // m between two posts along the perimeter
const COL_STEP = 0.14; // m between two cloth columns (dense: the folds are real geometry)
const ROWS = 16; // cloth rows from the ground to the top rail
const SAG = 0.042; // m the top edge sags between two posts
const TILE = PBR_TILES.tarp; // metres covered by one tile of the fabric photo (weave grain)
// Linear mean of the fabric photo colour (printed by the conversion script): the tint multiplies the photo by
// venue colour / mean, so the cloth keeps the venue colour with the weave variation of the photo on top.
const FABRIC_MEAN = 0.1117;
const FABRIC_GAIN = 1.22;

type TarpLook = { cloth: number; sheen: number; post: number };
/** Cloth, sheen and post colours per outdoor venue (deep, slightly desaturated greens and navy). */
export const TARPS: Partial<Record<SurfaceName, TarpLook>> = {
  hard: { cloth: 0x1c2b45, sheen: 0x7d92b4, post: 0x3a4350 },
  clay: { cloth: 0x1e4631, sheen: 0x9fc0a2, post: 0x3b463d }, // Circolo dei Pini: club green windscreen
  grass: { cloth: 0x1e3829, sheen: 0x8fae91, post: 0x36423a },
};

/** Tarp rectangle of a venue (same line the cloth follows on the straights): inside the front wall by tarpGap. */
export function tarpLine(surface: SurfaceName): { x: number; z: number } {
  const plan = venueFor(surface).plan;
  const poly: [number, number][] = [];
  for (const e of loop(plan, -COURT.tarpGap)) poly.push([e.ax, e.az]);
  let x = 0;
  let z = 0;
  for (const [px, pz] of poly) {
    x = Math.max(x, Math.abs(px));
    z = Math.max(z, Math.abs(pz));
  }
  const round = (v: number): number => Math.round(v * 1000) / 1000;
  return { x: round(x), z: round(z) };
}

/**
 * Displacement of the cloth along the outward normal at (s metres along, v 0..1 up): hanging drapes (about 1.3–2.6 m
 * waves), medium ripples and the gathered hem near the ground. `postDist` is the distance in metres from the nearest
 * post: the zip ties hold the cloth nearly flat there and leave a fan of short creases; midway between two posts the
 * cloth billows freely (`tie` 1).
 */
function clothOffset(s: number, v: number, seed: number, postDist: number): number {
  const tie = Math.min(1, postDist * 1.25);
  const drape = 0.042 * Math.sin(s * 2.4 + seed) + 0.026 * Math.sin(s * 0.9 + 1.3 + seed * 0.7);
  const mid = 0.018 * Math.sin(s * 5.6 + seed * 1.9) + 0.011 * Math.sin(s * 9.1 + v * 2.4 + seed);
  const gather = 0.016 * Math.sin(s * 15.0 + 1.7 * Math.sin(s * 1.3 + seed)) * (1 - v) * (1 - v);
  const crease = 0.03 * Math.exp(-(postDist * postDist) / 0.05) * Math.sin(v * 24.0 + seed + s * 2.6) * (0.4 + 0.6 * v);
  // folded hems: a raised strip along the top rail (v > 0.9375) and the grounded bottom hem (v < 0.0625)
  const hem = (v > 0.9375 ? 0.016 : 0) + (v < 0.0625 ? 0.012 : 0);
  return hem + crease + (0.35 + 0.65 * tie) * (drape * (1 - 0.45 * v) + mid * (1 - 0.3 * v) + gather);
}

function buildCloth(sides: E[], height: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const tarp: number[] = []; // V5: (metres along the cloth, wind weight: 0 at posts and rail, 1 mid panel)
  const idx: number[] = [];
  let across = 0; // metres from the first post: cloth phase and UV are continuous round the loop
  for (const e of sides) {
    const n = Math.max(2, Math.ceil(e.len / COL_STEP));
    const base = pos.length / 3;
    for (let c = 0; c <= n; c++) {
      const t = c / n;
      const x = e.ax + (e.bx - e.ax) * t;
      const z = e.az + (e.bz - e.az) * t;
      const s = across + e.len * t;
      const frac = (e.len * t) / POST_EVERY;
      const sag = SAG * Math.sin(Math.PI * (frac - Math.floor(frac))) ** 2; // top edge dips between posts
      const postDist = Math.abs(frac - Math.round(frac)) * POST_EVERY; // metres from the nearest post
      const tie = Math.min(1, postDist * 1.25);
      for (let r = 0; r <= ROWS; r++) {
        const v = r / ROWS;
        const w = clothOffset(s, v, across * 0.07, postDist);
        pos.push(x + e.nx * w, 0.01 + (height - sag) * v, z + e.nz * w);
        uv.push(s / TILE, (v * height) / TILE);
        tarp.push(s, tie * Math.sin(Math.PI * v));
      }
    }
    for (let c = 0; c < n; c++) {
      for (let r = 0; r < ROWS; r++) {
        const a = base + c * (ROWS + 1) + r;
        const b = a + (ROWS + 1);
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    across += e.len;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aTarp', new THREE.Float32BufferAttribute(tarp, 2)); // V5: billow weight
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

type PostSpot = { x: number; z: number; nx: number; nz: number };
/** Posts every POST_EVERY metres round the loop and a thin top rail along every edge; collects the post spots. */
function buildFrame(sides: E[], height: number, posts: PostSpot[]): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  let sincePost = 99;
  for (const e of sides) {
    // rail along the edge (slightly above the cloth top)
    const rail = new THREE.CylinderGeometry(0.017, 0.017, e.len + 0.04, 6);
    rail.rotateZ(Math.PI / 2);
    rail.rotateY(Math.atan2(-e.bz + e.az, e.bx - e.ax));
    rail.translate((e.ax + e.bx) / 2, height + 0.015, (e.az + e.bz) / 2);
    parts.push(rail);
    const n = Math.max(1, Math.round(e.len / POST_EVERY));
    for (let i = 0; i < n; i++) {
      if (i === 0 && sincePost < POST_EVERY * 0.6) continue; // corner shared with the previous edge
      const t = i / n;
      const post = new THREE.CylinderGeometry(0.021, 0.024, height + 0.07, 6);
      const px = e.ax + (e.bx - e.ax) * t + e.nx * 0.045;
      const pz = e.az + (e.bz - e.az) * t + e.nz * 0.045;
      post.translate(px, (height + 0.07) / 2, pz);
      parts.push(post);
      posts.push({ x: px, z: pz, nx: e.nx, nz: e.nz });
      sincePost = 0;
    }
    sincePost += e.len;
  }
  const merged = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return merged;
}

/** Black zip ties holding the cloth to every post at two heights, each with its little tie head. */
function buildTies(posts: PostSpot[], height: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const p of posts) {
    for (const y of [height - 0.06, 0.3]) {
      const ring = new THREE.CylinderGeometry(0.03, 0.03, 0.03, 7);
      ring.translate(p.x, y, p.z);
      parts.push(ring);
      const head = new THREE.BoxGeometry(0.034, 0.012, 0.018);
      head.rotateY(Math.atan2(p.nx, p.nz));
      head.translate(p.x + p.nx * 0.045, y, p.z + p.nz * 0.045);
      parts.push(head);
    }
  }
  const merged = mergeGeometries(parts)!;
  for (const q of parts) q.dispose();
  return merged;
}

/** Add the tarpaulins of an outdoor venue to `court`. Indoors there are none. */
export async function addTarps(court: THREE.Group, surface: SurfaceName, base: string): Promise<void> {
  const look = TARPS[surface];
  if (!look) return;
  const set = (await loadPbrKinds(base, TARP_KINDS)).tarp;
  const sides = loop(venueFor(surface).plan, -COURT.tarpGap);
  const geo = buildCloth(sides, TARP_HEIGHT);
  // Physical cloth: the photo weave (tinted to the venue colour) with sheen for the grazing rim of woven fabric.
  // Without the photos (offline) the cloth falls back to the flat venue colour, still with the real folded geometry.
  const tint = new THREE.Color(look.cloth);
  const k = FABRIC_GAIN / FABRIC_MEAN;
  const cloth = new THREE.MeshPhysicalMaterial({
    color: set ? new THREE.Color(tint.r * k, tint.g * k, tint.b * k) : look.cloth,
    map: set?.map ?? null,
    normalMap: set?.normalMap ?? null,
    roughnessMap: set?.roughnessMap ?? null,
    roughness: set ? 1 : 0.86,
    metalness: 0,
    sheen: 1, // cloth sheen: the grazing rim that makes the fabric read as woven, not plastic
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(look.sheen),
    side: THREE.DoubleSide,
  });
  if (set) cloth.normalScale.set(1.4, 1.4);
  // V5: light billow (1-4 cm) travelling along the cloth; fixed at the posts and the top rail.
  applyPropWind(cloth, 'tarp', tarpWindGlsl(), 'attribute vec2 aTarp;');
  const frameMat = new THREE.MeshPhysicalMaterial({ color: look.post, roughness: 0.34, metalness: 0.85, anisotropy: 0.5 });
  const group = new THREE.Group();
  group.name = 'tarps';
  const clothMesh = new THREE.Mesh(geo, cloth);
  clothMesh.name = 'tarp-cloth';
  clothMesh.castShadow = false;
  clothMesh.receiveShadow = true;
  group.add(clothMesh);
  const posts: PostSpot[] = [];
  const frame = new THREE.Mesh(buildFrame(sides, TARP_HEIGHT, posts), frameMat);
  frame.name = 'tarp-frame';
  frame.castShadow = false;
  frame.receiveShadow = true;
  group.add(frame);
  const ties = new THREE.Mesh(buildTies(posts, TARP_HEIGHT), new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.55, metalness: 0.1 }));
  ties.name = 'tarp-ties';
  ties.castShadow = false;
  ties.receiveShadow = true;
  group.add(ties);
  court.add(group);
}

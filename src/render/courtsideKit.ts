// Per-venue court kit (MD 3.4, step S3): kit bags, towels and (Arena antica) stone benches, built in code as
// low-poly vertex-coloured geometry and merged into ONE draw call (`courtside-kit`). The colours come from
// Style.court (venues/types.ts): every stadium bags and towels its own way. Line judges are real photo scans
// since Tappa 3 (officials.ts, placed in courtside.ts).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { SurfaceName } from '../sim/ball.ts';
import { venueFor } from './venues/index.ts';
import type { CourtStyle } from './venues/types.ts';

export type KitSpot = { x: number; z: number; yaw: number };
export const CHAIR_FILES = { mint: 'umpire-chair/chair-mint.glb', sf: 'umpire-chair/chair-sf.glb' } as const;
const TOWEL_X = 0.34; // folded towel on the bench, offset toward one end (bench local, +x)
const TOWEL_Z = 0.13; // toward the court (bench local +z is the seat front)
const SEAT_Y = 0.462; // top of the wooden bench seat (m)
const STONE_Y = 0.458; // top of the stone bench slab (m)

/** Umpire chair for a venue: the style's own chair and tint, unless `?sedia=` forces one model. */
export function chairFor(surface: SurfaceName, override: string | null): { file: string; tint: number } {
  const cs = venueFor(surface).style.court;
  const kind = override === 'sketchfab' ? 'sf' : override === 'mint' ? 'mint' : (cs?.chair ?? 'mint');
  const tint = kind === cs?.chair ? (cs?.chairTint ?? 0xffffff) : 0xffffff;
  return { file: CHAIR_FILES[kind], tint };
}

/** Kit bag spots: on the ground beside the net-side end of every bench. */
export function bagSpots(benches: { x: number; z: number }[]): KitSpot[] {
  return benches.map((b) => ({ x: b.x - 1.35 * Math.sign(b.x), z: b.z - 0.1 * Math.sign(b.z), yaw: 0.22 * Math.sign(b.z) }));
}

// ---- Low-poly geometry helpers (vertex colours) ----
function colored(geo: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  const c = new THREE.Color(color);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return g;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, color: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return colored(g, color);
}

/** Cylinder from point a to point b (bag handles and straps). */
function rod(a: [number, number, number], b: [number, number, number], r1: number, r2: number, color: number): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const g = new THREE.CylinderGeometry(r2, r1, d.length(), 6);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  const mid = va.add(vb).multiplyScalar(0.5);
  g.translate(mid.x, mid.y, mid.z);
  return colored(g, color);
}

// ---- Pieces (each faces +z, origin at the ground / centre) ----
/** Kit bag (duffel) with end straps, pocket, handles and a towel on top that hangs down the court side. */
function bagGeo(k: CourtStyle['kit']): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const body = new THREE.CapsuleGeometry(0.135, 0.38, 3, 10);
  body.rotateZ(Math.PI / 2);
  body.translate(0, 0.145, 0);
  parts.push(colored(body, k.bag));
  for (const x of [-0.17, 0.17]) {
    const band = new THREE.CylinderGeometry(0.139, 0.139, 0.07, 12);
    band.rotateZ(Math.PI / 2);
    band.translate(x, 0.145, 0);
    parts.push(colored(band, k.accent));
  }
  parts.push(box(0.24, 0.17, 0.05, -0.1, 0.14, 0.135, k.bagDark)); // front pocket
  parts.push(box(0.1, 0.035, 0.014, -0.1, 0.205, 0.162, k.accent)); // brand tag
  parts.push(box(0.4, 0.012, 0.028, 0, 0.281, 0, 0x1a1d22)); // zip
  for (const s of [-1, 1]) parts.push(rod([s * 0.13, 0.27, 0], [s * 0.035, 0.37, 0], 0.012, 0.012, 0x1f2328));
  parts.push(box(0.13, 0.035, 0.05, 0, 0.375, 0, 0x1f2328)); // grip
  parts.push(box(0.24, 0.018, 0.26, 0.1, 0.292, 0.01, k.towel)); // towel flat on top
  parts.push(box(0.24, 0.15, 0.016, 0.1, 0.22, 0.147, k.towel)); // towel hanging on the court side
  parts.push(box(0.242, 0.021, 0.05, 0.1, 0.293, 0.075, k.towelStripe)); // stripe
  return merge(parts);
}

/** Folded towel for a bench seat (origin at the bottom centre). */
function towelGeo(k: CourtStyle['kit']): THREE.BufferGeometry {
  return merge([box(0.4, 0.05, 0.3, 0, 0.025, 0, k.towel), box(0.404, 0.054, 0.055, 0, 0.026, 0.075, k.towelStripe)]);
}

/** Stone bench (Arena antica): slab on two blocks, same shape in every Arena antica row. */
export function stoneBenchGeo(color: number): THREE.BufferGeometry {
  const dark = new THREE.Color(color).multiplyScalar(0.84).getHex();
  return merge([
    box(1.86, 0.12, 0.52, 0, 0.4, 0, color),
    box(0.18, 0.34, 0.46, -0.7, 0.17, 0, dark),
    box(0.18, 0.34, 0.46, 0.7, 0.17, 0, dark),
  ]);
}

/** Add the venue's court kit (bags, towels, stone benches) to `parent` as one merged mesh. */
export function addCourtKit(parent: THREE.Group, surface: SurfaceName, benches: { x: number; z: number; yaw: number }[]): void {
  const st = venueFor(surface).style;
  const cs = st.court;
  if (!cs) return;
  const k = cs.kit;
  const parts: THREE.BufferGeometry[] = [];
  for (const s of bagSpots(benches)) {
    const g = bagGeo(k);
    g.rotateY(s.yaw);
    g.translate(s.x, 0, s.z);
    parts.push(g);
  }
  for (const b of benches) {
    const stone = cs.bench === 'stone';
    if (stone) {
      const g = stoneBenchGeo(st.benchColor ?? 0xb98f6c);
      g.rotateY(b.yaw);
      g.translate(b.x, 0, b.z);
      parts.push(g);
    }
    const t = towelGeo(k);
    t.translate(TOWEL_X, stone ? STONE_Y : SEAT_Y, TOWEL_Z);
    t.rotateY(b.yaw);
    t.translate(b.x, 0, b.z);
    parts.push(t);
  }
  const mesh = new THREE.Mesh(merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = 'courtside-kit';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.geometry.computeBoundingSphere();
  parent.add(mesh);
}

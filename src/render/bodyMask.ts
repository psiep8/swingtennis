// Atleta MPFB (athlete-m.glb, athlete-o.glb): maglietta, pantaloncini e scarpe sono mesh separate; il corpo sotto
// resta nel GLB e con le ossa in movimento esce dai vestiti (strappi bianchi su spalle, collo e vita). Qui, in posa
// di riposo, si ritirano di ~1 cm verso l'interno i vertici del corpo sotto un vestito: niente buchi, il corpo resta
// intero ma dentro i vestiti. Solo per i modelli con la mesh "AthleteBody": gli altri (Grab3D) non vengono toccati.
import * as THREE from 'three';

const COVER = ['t-shirt', 'short', 'cargo_pants', 'shoes'];
const CELL = 0.06; // m (i GLB MPFB sono in metri)
const NEAR = 0.028; // m: oltre questa distanza dal vestito il corpo non lo tocca
const FULL = 0.012; // m: ritiro massimo, dove il corpo tocca il vestito
const EPS = 0.004; // spostamento di prova per misurare la scala geometria -> mondo del vertice

type Tri = { a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3 };

const _ab = new THREE.Vector3(), _ac = new THREE.Vector3(), _ap = new THREE.Vector3(), _bp = new THREE.Vector3();
const _cp = new THREE.Vector3(), _bc = new THREE.Vector3(), _q = new THREE.Vector3();

/** Closest point on triangle abc to p (Ericson, Real-Time Collision Detection). */
function closestOnTri(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
  const ab = _ab.subVectors(b, a), ac = _ac.subVectors(c, a), ap = _ap.subVectors(p, a);
  const d1 = ab.dot(ap), d2 = ac.dot(ap);
  if (d1 <= 0 && d2 <= 0) return out.copy(a);
  const bp = _bp.subVectors(p, b);
  const d3 = ab.dot(bp), d4 = ac.dot(bp);
  if (d3 >= 0 && d4 <= d3) return out.copy(b);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return out.copy(a).addScaledVector(ab, d1 / (d1 - d3));
  const cp = _cp.subVectors(p, c);
  const d5 = ab.dot(cp), d6 = ac.dot(cp);
  if (d6 >= 0 && d5 <= d6) return out.copy(c);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return out.copy(a).addScaledVector(ac, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return out.copy(b).addScaledVector(_bc.subVectors(c, b), (d4 - d3) / (d4 - d3 + (d5 - d6)));
  const denom = 1 / (va + vb + vc);
  return out.copy(a).addScaledVector(ab, vb * denom).addScaledVector(ac, vc * denom);
}

const cellKey = (x: number, y: number, z: number): string => `${x},${y},${z}`;

/** Rest world position of vertex i of a skinned mesh (bind pose, before any animation). */
function restPos(mesh: THREE.SkinnedMesh, i: number): THREE.Vector3 {
  const p = new THREE.Vector3();
  mesh.getVertexPosition(i, p);
  return p.applyMatrix4(mesh.matrixWorld);
}

/** Tucks the body vertices that sit under clothes inward; returns how many vertices moved (0 when not an MPFB athlete). */
export function maskBodyUnderClothes(model: THREE.Object3D): number {
  model.updateMatrixWorld(true);
  const bodies: THREE.SkinnedMesh[] = [];
  const covers: THREE.SkinnedMesh[] = [];
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh || !m.geometry.attributes.skinIndex) return;
    const n = m.name.toLowerCase();
    if (n === 'athletebody') bodies.push(m);
    else if (COVER.some((c) => n.includes(c))) covers.push(m);
  });
  const body = bodies[0];
  if (!body || !covers.length) return 0;

  // Clothes triangles in a grid: each triangle goes in every cell its bbox (grown by NEAR) touches.
  const tris: Tri[] = [];
  const grid = new Map<string, number[]>();
  for (const m of covers) {
    const g = m.geometry, idx = g.index;
    const n = idx ? idx.count : g.attributes.position!.count;
    for (let t = 0; t < n; t += 3) {
      const ia = idx ? idx.getX(t) : t, ib = idx ? idx.getX(t + 1) : t + 1, ic = idx ? idx.getX(t + 2) : t + 2;
      const tri: Tri = { a: restPos(m, ia), b: restPos(m, ib), c: restPos(m, ic) };
      const id = tris.push(tri) - 1;
      const lo = [Math.min(tri.a.x, tri.b.x, tri.c.x) - NEAR, Math.min(tri.a.y, tri.b.y, tri.c.y) - NEAR, Math.min(tri.a.z, tri.b.z, tri.c.z) - NEAR];
      const hi = [Math.max(tri.a.x, tri.b.x, tri.c.x) + NEAR, Math.max(tri.a.y, tri.b.y, tri.c.y) + NEAR, Math.max(tri.a.z, tri.b.z, tri.c.z) + NEAR];
      for (let x = Math.floor(lo[0]! / CELL); x <= Math.floor(hi[0]! / CELL); x++) {
        for (let y = Math.floor(lo[1]! / CELL); y <= Math.floor(hi[1]! / CELL); y++) {
          for (let z = Math.floor(lo[2]! / CELL); z <= Math.floor(hi[2]! / CELL); z++) {
            const k = cellKey(x, y, z);
            let list = grid.get(k);
            if (!list) grid.set(k, (list = []));
            list.push(id);
          }
        }
      }
    }
  }

  // I vertici sono quantizzati e interleaved: si leggono e scrivono solo con getX/getY/getZ e setX/setY/setZ.
  const bg = body.geometry;
  const pos = bg.attributes.position as THREE.BufferAttribute;
  const nrm = bg.attributes.normal as THREE.BufferAttribute | undefined;
  if (!nrm || typeof pos.getX !== 'function') return 0; // formato MPFB atteso
  const count = pos.count;
  const p = new THREE.Vector3(), n = new THREE.Vector3(), tmp = new THREE.Vector3();
  let moved = 0;
  for (let i = 0; i < count; i++) {
    body.getVertexPosition(i, p);
    p.applyMatrix4(body.matrixWorld);
    const list = grid.get(cellKey(Math.floor(p.x / CELL), Math.floor(p.y / CELL), Math.floor(p.z / CELL)));
    if (!list) continue;
    let best = NEAR * NEAR, hit = -1;
    for (const id of list) {
      const tr = tris[id]!;
      closestOnTri(p, tr.a, tr.b, tr.c, _q);
      const d2 = _q.distanceToSquared(p);
      if (d2 < best) { best = d2; hit = id; }
    }
    if (hit < 0 || best < 1e-8) continue;
    const dist = Math.sqrt(best);
    n.set(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
    if (n.lengthSq() < 0.25) continue; // normale degenere
    n.normalize();
    const k = 1 - dist / NEAR; // 0 al bordo della zona, 1 dove tocca il vestito
    const want = FULL * k * k * (3 - 2 * k);
    // Spostamento in unità della geometria: si misura quanto EPS di geometria vale nel mondo per questo vertice.
    const r0 = pos.getX(i), r1 = pos.getY(i), r2 = pos.getZ(i);
    pos.setX(i, r0 + n.x * EPS); pos.setY(i, r1 + n.y * EPS); pos.setZ(i, r2 + n.z * EPS);
    body.getVertexPosition(i, tmp);
    tmp.applyMatrix4(body.matrixWorld);
    const perRaw = tmp.distanceTo(p) / EPS; // metri nel mondo per unità di geometria
    const back = perRaw > 0.05 ? want / perRaw : 0;
    pos.setX(i, r0 - n.x * back); pos.setY(i, r1 - n.y * back); pos.setZ(i, r2 - n.z * back);
    moved++;
  }
  if (moved) {
    pos.needsUpdate = true;
    bg.computeBoundingSphere();
    bg.computeBoundingBox();
  }
  return moved;
}

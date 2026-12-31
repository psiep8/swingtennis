// Atleta MPFB (athlete-m.glb, athlete-o.glb): nel GLB la mesh è nella posa "A" (braccia in basso e avanti, mani
// alle anche) mentre lo scheletro è in posa T. Il gioco ruota le ossa partendo dalla posa T: sulle braccia il
// risultato era doppio (gomiti storti, dita allungate in strisce fino alla faccia). Qui, una volta sola al
// caricamento, la mesh viene riportata nella posa T dello scheletro: ogni osso del braccio fa ruotare i propri
// vertici attorno al giunto, come una posa normale. Le posizioni della posa A si stimano dalla mesh stessa (incroci
// dei pesi tra i due ossi, assi dei gruppi di vertici, dita). Senza mesh "AthleteBody" non si tocca nulla.
import * as THREE from 'three';

// Posa T -> posa A di un osso: x' = to + rot * (x - from). Per riportare in T: x = from + rot^-1 * (x' - to).
type Rigid = { rotInv: THREE.Quaternion; toA: THREE.Vector3; fromT: THREE.Vector3 };
type Side = 'Right' | 'Left';

type V3 = THREE.Vector3;
const V3 = THREE.Vector3;
const frameQ = (f: V3, palm: V3): THREE.Quaternion => {
  const y = f.clone().normalize();
  const z = palm.clone().addScaledVector(y, -palm.dot(y)).normalize();
  const x = new V3().crossVectors(y, z).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
};

/** Trasformazione riposo della mesh: modello = grezzo * s + t (uniforme, una per mesh). */
function meshMap(m: THREE.SkinnedMesh): { s: number; t: V3 } {
  const m0 = new THREE.Matrix4().multiplyMatrices(m.skeleton.bones[0]!.matrixWorld, m.skeleton.boneInverses[0]!);
  return { s: m0.elements[0]!, t: new V3(m0.elements[12], m0.elements[13], m0.elements[14]) };
}

/** Riporta la mesh MPFB nella posa T del suo scheletro; restituisce quante mesh ha trasformato (0 = niente). */
export function alignAthleteToSkeleton(model: THREE.Object3D): number {
  model.updateMatrixWorld(true);
  const bones: Record<string, THREE.Bone> = {};
  const skins: THREE.SkinnedMesh[] = [];
  const bodies: THREE.SkinnedMesh[] = [];
  model.traverse((o) => {
    const b = o as THREE.Bone;
    if (b.isBone) bones[b.name] = b;
    const m = o as THREE.SkinnedMesh;
    if (m.isSkinnedMesh && m.geometry.attributes.skinIndex) {
      skins.push(m);
      if (m.name.toLowerCase() === 'athletebody') bodies.push(m);
    }
  });
  const body = bodies[0];
  if (!body || skins.length < 2) return 0;
  const need = ['RightArm', 'RightForeArm', 'RightHand', 'RightHandMiddle1', 'RightHandIndex1', 'RightHandPinky1', 'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftHandMiddle1', 'LeftHandIndex1', 'LeftHandPinky1'];
  if (need.some((n) => !bones[n])) return 0;

  const bm = meshMap(body);
  const pos = body.geometry.attributes.position as THREE.BufferAttribute;
  const si = body.geometry.attributes.skinIndex as THREE.BufferAttribute;
  const sw = body.geometry.attributes.skinWeight as THREE.BufferAttribute;
  const n = pos.count;
  const sk = body.skeleton;
  const wts: Record<string, number>[] = [];
  const pts: V3[] = [];
  for (let i = 0; i < n; i++) {
    const w: Record<string, number> = {};
    for (let k = 0; k < 4; k++) {
      const name = sk.bones[si.getComponent(i, k)]?.name;
      const v = sw.getComponent(i, k);
      if (name && v > 0) w[name] = (w[name] ?? 0) + v;
    }
    wts.push(w);
    pts.push(new V3(pos.getX(i) * bm.s + bm.t.x, pos.getY(i) * bm.s + bm.t.y, pos.getZ(i) * bm.s + bm.t.z));
  }
  const centroid = (pred: (w: Record<string, number>) => boolean): V3 | null => {
    const c = new V3();
    let cnt = 0;
    for (let i = 0; i < n; i++) if (pred(wts[i]!)) { c.add(pts[i]!); cnt++; }
    return cnt ? c.multiplyScalar(1 / cnt) : null;
  };
  const strong = (name: string): V3 | null => centroid((w) => (w[name] ?? 0) >= 0.6);
  // Asse principale dei vertici che pesano quasi solo su un osso (cilindro del braccio / avambraccio).
  const axisOf = (name: string): { c: V3; d: V3 } | null => {
    const list: V3[] = [];
    for (let i = 0; i < n; i++) if ((wts[i]![name] ?? 0) >= 0.8) list.push(pts[i]!);
    if (list.length < 6) return null;
    const c = new V3();
    for (const p of list) c.add(p);
    c.multiplyScalar(1 / list.length);
    const cov = new Array<number>(9).fill(0);
    for (const p of list) {
      const dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z;
      cov[0]! += dx * dx; cov[1]! += dx * dy; cov[2]! += dx * dz;
      cov[3]! += dy * dx; cov[4]! += dy * dy; cov[5]! += dy * dz;
      cov[6]! += dz * dx; cov[7]! += dz * dy; cov[8]! += dz * dz;
    }
    let v = new V3(1, 0.5, 0.2);
    for (let it = 0; it < 60; it++) {
      v = new V3(cov[0]! * v.x + cov[1]! * v.y + cov[2]! * v.z, cov[3]! * v.x + cov[4]! * v.y + cov[5]! * v.z, cov[6]! * v.x + cov[7]! * v.y + cov[8]! * v.z).normalize();
    }
    return { c, d: v };
  };

  const rigids = new Map<string, Rigid>();
  for (const side of ['Right', 'Left'] as Side[]) {
    const wp = (name: string): V3 => bones[name]!.getWorldPosition(new V3());
    const S = wp(`${side}Arm`), E_T = wp(`${side}ForeArm`), W_T = wp(`${side}Hand`);
    const L1 = S.distanceTo(E_T), L2 = E_T.distanceTo(W_T);
    const mix = centroid((w) => (w[`${side}Arm`] ?? 0) >= 0.2 && (w[`${side}ForeArm`] ?? 0) >= 0.2);
    const fp = axisOf(`${side}ForeArm`);
    const cI = strong(`${side}HandIndex1`), cM = strong(`${side}HandMiddle1`), cP = strong(`${side}HandPinky1`);
    if (!mix || !fp || !cI || !cM || !cP) return 0;
    if (side === 'Right' && mix.distanceTo(E_T) < 0.05) return 0; // già in posa T
    // Posa A stimata: spalla fissa, gomito dal punto d'incrocio dei pesi, avambraccio dall'asse del gruppo,
    // polso a lunghezza vera, mano e palmo dalle dita.
    const u1 = mix.clone().sub(S).normalize();
    const u2 = fp.d.clone().multiplyScalar(Math.sign(fp.d.dot(fp.c.clone().sub(mix))) || 1).normalize();
    const E_A = S.clone().addScaledVector(u1, L1);
    const W_A = E_A.clone().addScaledVector(u2, L2);
    const f_A = cI.clone().add(cM).add(cP).multiplyScalar(1 / 3).sub(W_A).normalize();
    const acrossA = cI.clone().sub(cP);
    acrossA.addScaledVector(f_A, -acrossA.dot(f_A)).normalize();
    const palm_A = side === 'Right' ? new V3().crossVectors(acrossA, f_A).normalize() : new V3().crossVectors(f_A, acrossA).normalize();
    const f_T = wp(`${side}HandMiddle1`).sub(W_T).normalize();
    const acrossT = wp(`${side}HandIndex1`).sub(wp(`${side}HandPinky1`));
    acrossT.addScaledVector(f_T, -acrossT.dot(f_T)).normalize();
    const palm_T = side === 'Right' ? new V3().crossVectors(acrossT, f_T).normalize() : new V3().crossVectors(f_T, acrossT).normalize();
    const qArm = frameQ(u1, palm_A).multiply(frameQ(E_T.clone().sub(S).normalize(), palm_T).invert());
    const qFore = frameQ(u2, palm_A).multiply(frameQ(W_T.clone().sub(E_T).normalize(), palm_T).invert());
    const qHand = frameQ(f_A, palm_A).multiply(frameQ(f_T, palm_T).invert());
    const put = (name: string, q: THREE.Quaternion, toA: V3, fromT: V3): void => {
      if (bones[name]) rigids.set(name, { rotInv: q.clone().invert(), toA, fromT });
    };
    put(`${side}Arm`, qArm, S, S);
    put(`${side}ForeArm`, qFore, E_A, E_T);
    put(`${side}Hand`, qHand, W_A, W_T);
    // Dita: in posa A sono distese come in posa T, quindi seguono la mano intera.
    for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) for (let j = 1; j <= 3; j++) put(`${side}Hand${f}${j}`, qHand, W_A, W_T);
  }
  return applyRigids(skins, rigids);
}

function applyRigids(skins: THREE.SkinnedMesh[], rigids: Map<string, Rigid>): number {
  let done = 0;
  const p = new V3(), q = new V3(), nRaw = new V3();
  for (const m of skins) {
    // I vertici sono quantizzati (Int16 normalizzato, al massimo ±1 nello spazio grezzo): in posa T le braccia
    // possono uscire da quel limite (atleta più basso), quindi si riscrive position/normal in virgola mobile.
    const pos = m.geometry.attributes.position;
    const nrm = m.geometry.attributes.normal;
    if (!pos || !nrm) continue;
    const { s, t } = meshMap(m);
    const si = m.geometry.attributes.skinIndex as THREE.BufferAttribute;
    const sw = m.geometry.attributes.skinWeight as THREE.BufferAttribute;
    const bn = m.skeleton.bones;
    const count = pos.count;
    const outP = new Float32Array(count * 3), outN = new Float32Array(count * 3);
    let touched = false;
    for (let i = 0; i < count; i++) {
      const ids = [si.getComponent(i, 0), si.getComponent(i, 1), si.getComponent(i, 2), si.getComponent(i, 3)];
      const ws = [sw.getComponent(i, 0), sw.getComponent(i, 1), sw.getComponent(i, 2), sw.getComponent(i, 3)];
      const nx = nrm.getX(i), ny = nrm.getY(i), nz = nrm.getZ(i);
      let any = false;
      for (let k = 0; k < 4; k++) if (ws[k]! > 0 && rigids.has(bn[ids[k]!]?.name ?? '')) { any = true; break; }
      if (!any) {
        outP[i * 3] = pos.getX(i); outP[i * 3 + 1] = pos.getY(i); outP[i * 3 + 2] = pos.getZ(i);
        outN[i * 3] = nx; outN[i * 3 + 1] = ny; outN[i * 3 + 2] = nz;
        continue;
      }
      const x = pos.getX(i) * s + t.x, y = pos.getY(i) * s + t.y, z = pos.getZ(i) * s + t.z;
      let dx = 0, dy = 0, dz = 0, fx = 0, fy = 0, fz = 0;
      p.set(x, y, z);
      for (let k = 0; k < 4; k++) {
        const w = ws[k]!;
        if (w <= 0) continue;
        const r = rigids.get(bn[ids[k]!]?.name ?? '');
        if (r) {
          q.copy(p).sub(r.toA).applyQuaternion(r.rotInv).add(r.fromT).sub(p);
          dx += q.x * w; dy += q.y * w; dz += q.z * w;
        }
        nRaw.set(nx, ny, nz);
        if (r) nRaw.applyQuaternion(r.rotInv);
        fx += nRaw.x * w; fy += nRaw.y * w; fz += nRaw.z * w;
      }
      outP[i * 3] = (x + dx - t.x) / s; outP[i * 3 + 1] = (y + dy - t.y) / s; outP[i * 3 + 2] = (z + dz - t.z) / s;
      const fl = Math.hypot(fx, fy, fz);
      if (fl > 1e-5) { outN[i * 3] = fx / fl; outN[i * 3 + 1] = fy / fl; outN[i * 3 + 2] = fz / fl; }
      else { outN[i * 3] = nx; outN[i * 3 + 1] = ny; outN[i * 3 + 2] = nz; }
      touched = true;
    }
    if (touched) {
      m.geometry.setAttribute('position', new THREE.BufferAttribute(outP, 3));
      m.geometry.setAttribute('normal', new THREE.BufferAttribute(outN, 3));
      m.geometry.computeBoundingSphere(); m.geometry.computeBoundingBox();
      done++;
    }
  }
  return done;
}

// Atleta MPFB (athlete-m.glb, athlete-o.glb): la mesh nel GLB è in posa A e lo scheletro in posa T.
// poseFix la riporta in posa T (dita comprese); bodyMask ritira il corpo sotto i vestiti.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { alignAthleteToSkeleton } from '../src/render/poseFix.ts';
import { maskBodyUnderClothes } from '../src/render/bodyMask.ts';

async function loadAthlete(file: string): Promise<THREE.Object3D> {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
  const buf = fs.readFileSync(file);
  const jl = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jl).toString('utf8'));
  delete json.images; delete json.textures; delete json.samplers;
  for (const m of json.materials ?? []) {
    delete m.pbrMetallicRoughness?.baseColorTexture; delete m.pbrMetallicRoughness?.metallicRoughnessTexture;
    delete m.normalTexture; delete m.emissiveTexture; delete m.occlusionTexture;
  }
  let js = Buffer.from(JSON.stringify(json));
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const tail = buf.subarray(20 + jl);
  const header = Buffer.alloc(20);
  header.write('glTF', 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(20 + js.length + tail.length, 8); header.writeUInt32LE(js.length, 12); header.write('JSON', 16);
  const ab = Buffer.concat([header, js, tail]);
  const scene = await new Promise<THREE.Object3D>((res, rej) => {
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(ab.buffer.slice(ab.byteOffset, ab.byteOffset + ab.byteLength), '', (g) => res(g.scene), rej);
  });
  scene.updateMatrixWorld(true);
  return scene;
}

function bodyOf(model: THREE.Object3D): THREE.SkinnedMesh {
  let body: THREE.SkinnedMesh | null = null;
  model.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh && m.name.toLowerCase() === 'athletebody') body = m; });
  assert.ok(body, 'mesh AthleteBody presente');
  return body!;
}

const cashes = [
  { file: 'public/models/characters/athlete-m.glb', alto: 1.9 },
  { file: 'public/models/characters/athlete-o.glb', alto: 1.69 },
];

for (const c of cashes) {
  test(`MPFB ${c.file.split('/').pop()}: da posa A a posa T, braccia e dita al loro posto`, async () => {
    const model = await loadAthlete(c.file);
    const body = bodyOf(model);
    const n = alignAthleteToSkeleton(model);
    assert.equal(n, 2, 'corpo e maglietta riallineati');
    model.updateMatrixWorld(true);
    body.skeleton.update();
    assert.equal(alignAthleteToSkeleton(model), 0, 'seconda chiamata: niente da fare');
    const pos = body.geometry.attributes.position as THREE.BufferAttribute;
    assert.equal(pos.normalized, false, 'posizioni in virgola mobile: le braccia in T escono dalla quantizzazione ±1');

    const p = new THREE.Vector3();
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.count; i++) {
      body.getVertexPosition(i, p);
      for (let d = 0; d < 3; d++) { lo[d] = Math.min(lo[d]!, p.getComponent(d)); hi[d] = Math.max(hi[d]!, p.getComponent(d)); }
    }
    // Posa T: braccia orizzontali fino a ±0.9 m, in piedi da 0 all'altezza dell'atleta.
    assert.ok(hi[0]! > 0.88 && hi[0]! < 0.97, `braccio sinistro disteso (${hi[0]!.toFixed(2)} m)`);
    assert.ok(lo[0]! < -0.88 && lo[0]! > -0.97, `braccio destro disteso (${lo[0]!.toFixed(2)} m)`);
    assert.ok(Math.abs(hi[0]! + lo[0]!) < 0.05, 'braccia simmetriche');
    assert.ok(lo[1]! > -0.05 && lo[1]! < 0.05, 'piedi a terra');
    assert.ok(Math.abs(hi[1]! - c.alto) < 0.08, `altezza ${hi[1]!.toFixed(2)} m vicino a ${c.alto}`);

    const si = body.geometry.attributes.skinIndex as THREE.BufferAttribute;
    const sw = body.geometry.attributes.skinWeight as THREE.BufferAttribute;
    const sk = body.skeleton;
    const dito = (name: string): THREE.Vector3 => {
      const sum = new THREE.Vector3(); let k = 0;
      for (let i = 0; i < pos.count; i++) {
        let bw = 0, dom = 0;
        for (let q = 0; q < 4; q++) { const w = sw.getComponent(i, q); if (w > bw) { bw = w; dom = si.getComponent(i, q) | 0; } }
        if (sk.bones[dom]?.name !== name) continue;
        body.getVertexPosition(i, p); sum.add(p); k++;
      }
      assert.ok(k > 0, `vertici di ${name}`);
      return sum.multiplyScalar(1 / k);
    };
    for (const [idx, side] of [['RightHandIndex1', -1], ['RightHandIndex3', -1], ['LeftHandIndex1', 1], ['LeftHandIndex3', 1]] as const) {
      const c3 = dito(idx);
      const bone = sk.bones.find((b) => b.name === idx)!.getWorldPosition(new THREE.Vector3());
      assert.ok(Math.sign(c3.x) === side && Math.abs(c3.x) > 0.8, `${idx} dal lato giusto (x=${c3.x.toFixed(2)})`);
      assert.ok(c3.distanceTo(bone) < 0.12, `${idx} vicino all'osso (${c3.distanceTo(bone).toFixed(2)} m)`);
      assert.ok(c3.y > 1.3 && c3.y < 1.45, `${idx} all'altezza della posa T (y=${c3.y.toFixed(2)})`);
    }
  });
}

test('MPFB maskBodyUnderClothes: ritira il corpo sotto i vestiti senza buchi', async () => {
  const model = await loadAthlete('public/models/characters/athlete-m.glb');
  alignAthleteToSkeleton(model);
  model.updateMatrixWorld(true);
  const body = bodyOf(model);
  body.skeleton.update();
  const pos = body.geometry.attributes.position as THREE.BufferAttribute;
  const before = Float32Array.from(pos.array as Float32Array);
  const moved = maskBodyUnderClothes(model);
  assert.ok(moved > 1000, `vertici del corpo ritirati (${moved})`);
  const after = pos.array as Float32Array;
  let maxShift = 0, changed = 0;
  for (let i = 0; i < before.length; i++) { const d = Math.abs(after[i]! - before[i]!); if (d > 0) changed++; if (d > maxShift) maxShift = d; }
  assert.ok(changed > 0, 'posizioni modificate');
  // Ritiro massimo 12 mm nel mondo; la scala grezza->mondo è ~0.95, quindi in unità grezze ~13 mm.
  assert.ok(maxShift < 0.02, `ritiro contenuto (${(maxShift * 1000).toFixed(1)} mm grezzi)`);
  let finite = true;
  for (let i = 0; i < after.length; i++) if (!Number.isFinite(after[i]!)) { finite = false; break; }
  assert.ok(finite, 'nessun vertice rovinato');
});

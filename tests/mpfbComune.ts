// G8 — funzioni comuni ai test dell'atleta (tests/mpfb.test.ts e tests/mpfbForme.test.ts).
// Caricano il GLB con il decoder Meshopt; gltfpack (-kn) lascia il nome e gli extra sul nodo nominato, con la mesh
// skinata in un nodo figlio senza nome.
import fs from 'node:fs';
import * as THREE from 'three';

export async function loadGlb(file: string): Promise<THREE.Object3D> {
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

export const CASI = [
  {
    key: 'uomo', alto: 1.85, braccio: 0.60, scarto: 0.06,
    file: 'public/models/characters/g8/atleta-uomo.glb',
    parti: ['corpo', 'capelli', 'maglia', 'pantaloncini', 'scarpe'],
  },
  {
    key: 'donna', alto: 1.75, braccio: 0.53, scarto: 0.06,
    file: 'public/models/characters/g8/atleta-donna.glb',
    parti: ['corpo', 'capelli', 'maglia', 'pantaloncini', 'scarpe'],
  },
];

export function skinned(model: THREE.Object3D): THREE.SkinnedMesh[] {
  const out: THREE.SkinnedMesh[] = [];
  model.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) out.push(o as THREE.SkinnedMesh); });
  return out;
}

export function nomeParte(m: THREE.SkinnedMesh): string {
  return /^mesh_\d+$/.test(m.name) && m.parent?.name ? m.parent.name : m.name;
}

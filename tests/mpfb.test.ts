// G8 — atleta fatto in Blender (art/atleta.blend -> public/models/characters/g8/*.glb).
// C1: il GLB arriva già pronto da Blender (mesh e scheletro nella stessa posa di riposo, vestiti tagliati in Blender).
// Il gioco non modifica mai i vertici: poseFix e bodyMask sono stati eliminati.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { TAA_MOTION_VECTORS_READY } from '../src/render/aaa.ts';
import { atletaCompleto, livelloAtleta } from '../src/render/parts.ts';

async function loadGlb(file: string): Promise<THREE.Object3D> {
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

// Nomi fissi dello scheletro (docs/SCHELETRO.md): 52 ossa di gioco + 6 di torsione + Root.
const OSSA_FISSE = [
  'Root', 'Hips', 'Spine', 'Spine01', 'Spine02', 'neck', 'Head',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftArmTwist1', 'LeftForeArmTwist1',
  'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'RightArmTwist1', 'RightForeArmTwist1',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'LeftUpLegTwist1',
  'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase', 'RightUpLegTwist1',
];
for (const s of ['Left', 'Right']) {
  for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) for (const j of [1, 2, 3]) OSSA_FISSE.push(`${s}Hand${f}${j}`);
}

const CASI = [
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

function skinned(model: THREE.Object3D): THREE.SkinnedMesh[] {
  const out: THREE.SkinnedMesh[] = [];
  model.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) out.push(o as THREE.SkinnedMesh); });
  return out;
}

// gltfpack (-kn) lascia il nome e gli extra sul nodo nominato, con la mesh skinata in un nodo figlio senza nome.
function nomeParte(m: THREE.SkinnedMesh): string {
  return /^mesh_\d+$/.test(m.name) && m.parent?.name ? m.parent.name : m.name;
}
function extraParte(m: THREE.SkinnedMesh): Record<string, unknown> {
  // three.js mette i nomi delle shape key in userData.targetNames: non sono extras del GLB.
  for (let o: THREE.Object3D | null = m; o; o = o.parent) {
    const ud = o.userData as Record<string, unknown> | undefined;
    if (ud && Object.keys(ud).some((k) => k !== 'targetNames')) return ud;
  }
  return {};
}

for (const c of CASI) {
  test(`G8 ${c.key}: uno scheletro, 59 ossa coi nomi fissi, 8 parti, posa di riposo già pronta`, async () => {
    const model = await loadGlb(c.file);
    const meshes = skinned(model);
    assert.equal(meshes.length, 8, 'corpo, occhi, ciglia, sopracciglia, capelli, maglia, pantaloncini, scarpe');
    const sk = meshes[0]!.skeleton;
    for (const m of meshes) assert.equal(m.skeleton, sk, 'tutte le parti usano lo stesso scheletro');
    const nomi = sk.bones.map((b) => b.name);
    assert.equal(nomi.length, 59, '59 ossa');
    assert.equal(new Set(nomi).size, 59, 'nessun nome doppio');
    for (const b of OSSA_FISSE) assert.ok(nomi.includes(b), `osso ${b} presente`);
    assert.ok(!nomi.includes('ball_l') && !nomi.includes('pelvis'), 'nomi MPFB grezzi rinominati');
    // Scheletro in posa di riposo alle altezze vere (non schiacciato vicino all'origine: serve a retarget e pose del gioco).
    const osso = (n: string): THREE.Vector3 => sk.bones.find((b) => b.name === n)!.getWorldPosition(new THREE.Vector3());
    assert.ok(osso('Hips').y > 0.8 && osso('Hips').y < 1.15, `Hips a riposo a ${osso('Hips').y.toFixed(2)} m`);
    assert.ok(osso('Head').y > 1.4 && osso('Head').y < 1.8, `Head a riposo a ${osso('Head').y.toFixed(2)} m`);
    assert.ok(osso('LeftFoot').y > -0.05 && osso('LeftFoot').y < 0.25, `LeftFoot a riposo a ${osso('LeftFoot').y.toFixed(2)} m`);
    assert.ok(osso('LeftHand').y > 0.85 && osso('LeftHand').y < 1.35, `LeftHand a riposo a ${osso('LeftHand').y.toFixed(2)} m`);
    assert.ok(Math.abs(osso('LeftHand').y - osso('RightHand').y) < 0.03, 'mani alla stessa altezza');

    const body = meshes.find((m) => nomeParte(m) === `Corpo_${c.key}`);
    assert.ok(body, `Corpo_${c.key} presente`);
    sk.update();
    body.updateMatrixWorld(true);
    const pos = body.geometry.attributes.position as THREE.BufferAttribute;
    const p = new THREE.Vector3();
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.count; i++) {
      body.getVertexPosition(i, p);
      p.applyMatrix4(body.matrixWorld); // il nodo mesh di gltfpack ha scala/traslazione proprie (dequantizzazione)
      for (let d = 0; d < 3; d++) { lo[d] = Math.min(lo[d]!, p.getComponent(d)); hi[d] = Math.max(hi[d]!, p.getComponent(d)); }
    }
    // Posa di riposo di MPFB (braccia rilassate in basso, non in T): mani a ~0,60 m (uomo) / ~0,53 m (donna) dall'asse.
    assert.ok(Math.abs(hi[0]! - c.braccio) < c.scarto, `braccio sinistro (${hi[0]!.toFixed(2)} m)`);
    assert.ok(Math.abs(lo[0]! + c.braccio) < c.scarto, `braccio destro (${lo[0]!.toFixed(2)} m)`);
    assert.ok(Math.abs(hi[0]! + lo[0]!) < 0.03, 'braccia simmetriche');
    assert.ok(hi[0]! - lo[0]! < 1.4, 'braccia giù (posa A), non in T');
    // Altezza dell'intero personaggio (capelli compresi: la pelle sotto i capelli è tolta in Blender, quindi il corpo da solo è un po' più basso).
    let cima = 0;
    for (const m of meshes) {
      const mp = m.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < mp.count; i += 3) {
        m.getVertexPosition(i, p);
        cima = Math.max(cima, p.applyMatrix4(m.matrixWorld).y);
      }
    }
    assert.ok(Math.abs(cima - c.alto) < 0.03, `altezza del personaggio ${cima.toFixed(3)} m vicina a ${c.alto}`);
    assert.ok(lo[1]! > 0.05 && lo[1]! < 0.25, 'piedi nascosti dalle scarpe (corpo tagliato in Blender)');
    assert.ok(lo[2]! < -0.05 && hi[2]! > 0.2, 'il personaggio guarda avanti (+z in glTF = -Y in Blender)');

    // Pesi: al massimo 4 ossa per vertice, somma 1, indici validi.
    const si = body.geometry.attributes.skinIndex as THREE.BufferAttribute;
    const sw = body.geometry.attributes.skinWeight as THREE.BufferAttribute;
    let sommaErrata = 0, indiceErrato = 0;
    for (let i = 0; i < pos.count; i += 7) {
      let s = 0;
      for (let q = 0; q < 4; q++) {
        s += sw.getComponent(i, q);
        if (sw.getComponent(i, q) > 1e-4 && (si.getComponent(i, q) | 0) >= 59) indiceErrato++;
      }
      if (Math.abs(s - 1) > 0.02) sommaErrata++;
    }
    assert.equal(indiceErrato, 0, 'indici osso validi');
    assert.equal(sommaErrata, 0, 'pesi normalizzati a 1');
    assert.ok(body.geometry.attributes.skinWeight.itemSize === 4, 'max 4 ossa per vertice');

    // Triangoli entro il budget di partenza "alta" (35.000).
    let tris = 0;
    for (const m of meshes) tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
    assert.ok(tris <= 35000, `triangoli ${tris} entro 35.000`);
  });

  test(`G8 ${c.key}: parti intercambiabili con zona nascosta dichiarata`, async () => {
    const model = await loadGlb(c.file);
    const meshes = skinned(model);
    for (const parte of c.parti) {
      const file = `public/models/characters/g8/parti/${c.key}/${parte}.glb`;
      assert.ok(fs.existsSync(file), `${file} esiste`);
      const pm = await loadGlb(file);
      const pmeshes = skinned(pm);
      assert.ok(pmeshes.length >= 1, `${parte}: almeno una mesh`);
      assert.equal(pmeshes[0]!.skeleton.bones.length, 59, `${parte}: scheletro completo (59 ossa)`);
      for (const m of pmeshes) {
        const nome = nomeParte(m);
        if (/^(Corpo|Occhi|Sopracciglia|Ciglia)/.test(nome)) continue;
        if (parte === 'capelli') continue; // i capelli hanno MhDeleteGroup/MhClothesName di MPFB
        const zona = String(extraParte(m).nasconde ?? '');
        assert.ok(zona.startsWith('Delete.'), `${nome}: dichiara la zona del corpo nascosta (${zona || 'manca'})`);
      }
    }
    // Maglia, pantaloncini e scarpe dichiarano ognuno la propria zona nascosta: sono indipendenti e sostituibili.
    const perParte = new Map(meshes.map((m) => [nomeParte(m), extraParte(m)]));
    const maglia = perParte.get(`Polo_${c.key}`) ?? perParte.get(`Tee_${c.key}`);
    assert.ok(String(maglia?.nasconde).startsWith('Delete.'), 'maglia: zona nascosta');
    assert.ok(String(perParte.get(`Shorts_${c.key}`)?.nasconde).startsWith('Delete.'), 'pantaloncini: zona nascosta');
    assert.ok(String(perParte.get(`Shoes_${c.key}`)?.nasconde).startsWith('Delete.'), 'scarpe: zona nascosta');
    const magliaNome = c.key === 'uomo' ? 'Polo' : 'Tee';
    const attese = [`Capelli_${c.key}`, `Ciglia_${c.key}`, `Corpo_${c.key}`, `Occhi_${c.key}`, `${magliaNome}_${c.key}`, `Shoes_${c.key}`, `Shorts_${c.key}`, `Sopracciglia_${c.key}`];
    assert.deepEqual([...perParte.keys()].sort(), attese.sort(), 'tutte le parti presenti');
  });
}

// Lato massimo di un'immagine WebP letta dall'intestazione (VP8X esteso, VP8 lossy o VP8L lossless).
function webpSize(buf: Buffer): { w: number; h: number } {
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP');
  const cc = buf.toString('ascii', 12, 16);
  if (cc === 'VP8X') return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3) };
  if (cc === 'VP8L') { const b = buf.readUInt32LE(21); return { w: 1 + (b & 0x3fff), h: 1 + ((b >> 14) & 0x3fff) }; }
  return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
}

// Spostamento massimo (m, spazio locale) dei vertici della mesh quando una forma va a 1 (campione ogni 4 vertici).
function spostamento(m: THREE.SkinnedMesh, forma: string): number {
  const d = m.morphTargetDictionary?.[forma];
  const infl = m.morphTargetInfluences;
  assert.ok(d !== undefined && infl, `${m.name}: manca la forma ${forma}`);
  const p = new THREE.Vector3();
  const n = m.geometry.attributes.position.count;
  const base: THREE.Vector3[] = [];
  for (let i = 0; i < n; i += 4) { m.getVertexPosition(i, p); base.push(p.clone()); }
  infl[d] = 1;
  let max = 0, k = 0;
  for (let i = 0; i < n; i += 4) { m.getVertexPosition(i, p); max = Math.max(max, p.distanceTo(base[k++]!)); }
  infl[d] = 0;
  return max;
}

const FORME = ['altezza', 'peso', 'muscolo', 'viso'];

for (const c of CASI) {
  test(`G8 ${c.key}: 4 shape key C3 su tutte le parti, i vestiti seguono il corpo`, async () => {
    const model = await loadGlb(c.file);
    const meshes = skinned(model);
    for (const m of meshes) {
      assert.equal(m.morphTargetInfluences?.length, 4, `${nomeParte(m)}: 4 forme`);
      for (const f of FORME) assert.ok(m.morphTargetDictionary?.[f] !== undefined, `${nomeParte(m)}: forma ${f}`);
    }
    const parte = (re: RegExp): THREE.SkinnedMesh => meshes.find((m) => re.test(nomeParte(m)))!;
    const corpo = parte(/^Corpo_/);
    // Ogni forma muove la mesh: il corpo cambia; maglia, pantaloncini e capelli seguono (non restano rigidi).
    for (const m of [corpo, parte(/^(Polo|Tee)_/), parte(/^Shorts_/), parte(/^Capelli_/)]) {
      assert.ok(spostamento(m, 'peso') > 0.002, `${nomeParte(m)}: si muove con 'peso'`);
    }
    assert.ok(spostamento(corpo, 'muscolo') > 0.002, "il corpo si muove con 'muscolo'");
    assert.ok(spostamento(corpo, 'viso') > 0.001, "la testa si muove con 'viso'");
    assert.ok(spostamento(parte(/^Sopracciglia_/), 'viso') > 0.001, 'le sopracciglia seguono il viso');
    // Altezza: con la forma a 1 il personaggio e' il 4% piu' alto e i piedi restano a terra.
    for (const m of meshes) m.morphTargetInfluences![m.morphTargetDictionary!.altezza!] = 1;
    const p = new THREE.Vector3();
    let cima = 0, suola = Infinity;
    for (const m of meshes) {
      const n = m.geometry.attributes.position.count;
      for (let i = 0; i < n; i += 3) {
        m.getVertexPosition(i, p); p.applyMatrix4(m.matrixWorld);
        cima = Math.max(cima, p.y);
        if (/^Shoes_/.test(nomeParte(m))) suola = Math.min(suola, p.y);
      }
    }
    assert.ok(Math.abs(cima - c.alto * 1.04) < 0.05, `altezza con 'altezza'=1: ${cima.toFixed(3)} m`);
    assert.ok(suola > -0.04 && suola < 0.08, `piedi a terra con 'altezza'=1 (${suola.toFixed(3)} m)`);
  });
}

const LODS = [
  { livello: 'media', tris: 20000, tex: 1024 },
  { livello: 'bassa', tris: 10000, tex: 512 },
];

for (const c of CASI) {
  test(`G8 ${c.key}: LOD media e bassa (budget triangoli e texture, 59 ossa, senza shape key)`, async () => {
    for (const l of LODS) {
      const file = c.file.replace(/\.glb$/, `-${l.livello}.glb`);
      assert.ok(fs.existsSync(file), `${file} esiste`);
      const buf = fs.readFileSync(file);
      const jl = buf.readUInt32LE(12);
      const json = JSON.parse(buf.subarray(20, 20 + jl).toString('utf8'));
      const bin = 20 + jl + 8;
      const immagini = (json.images ?? []) as { bufferView?: number }[];
      assert.ok(immagini.length > 0, `${l.livello}: texture presenti`);
      for (const im of immagini) {
        const bv = json.bufferViews[im.bufferView!] as { byteOffset?: number; byteLength: number };
        const off = bin + (bv.byteOffset ?? 0);
        const d = webpSize(buf.subarray(off, off + bv.byteLength));
        assert.ok(Math.max(d.w, d.h) <= l.tex, `${l.livello}: texture ${d.w}x${d.h} entro ${l.tex}`);
      }
      for (const m of json.meshes as { primitives: { targets?: unknown }[] }[]) {
        for (const p of m.primitives) assert.equal(p.targets, undefined, `${l.livello}: nessuna shape key`);
      }
      const model = await loadGlb(file);
      const meshes = skinned(model);
      assert.equal(meshes.length, 8, `${l.livello}: 8 parti`);
      const sk = meshes[0]!.skeleton;
      for (const m of meshes) {
        assert.equal(m.skeleton, sk, `${l.livello}: uno scheletro`);
        assert.equal(m.morphTargetInfluences?.length ?? 0, 0, `${l.livello}: senza forme`);
      }
      assert.equal(sk.bones.length, 59, `${l.livello}: 59 ossa`);
      let tris = 0;
      for (const m of meshes) tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
      assert.ok(tris <= l.tris, `${l.livello}: ${tris} triangoli entro ${l.tris}`);
      assert.ok(tris > l.tris * 0.5, `${l.livello}: ${tris} triangoli (LOD davvero ridotto, non vuoto)`);
    }
  });
}

test('G8 Fase 1: il gioco sceglie il LOD da ?lod= o dalla qualità', () => {
  assert.equal(livelloAtleta('bassa', 'alta'), 'bassa');
  assert.equal(livelloAtleta('media', null), 'media');
  assert.equal(livelloAtleta(null, 'bassa'), 'bassa');
  assert.equal(livelloAtleta(null, 'media'), 'media');
  assert.equal(livelloAtleta(null, 'alta'), 'alta');
  assert.equal(livelloAtleta('sconosciuto', null), 'alta');
  assert.equal(atletaCompleto('uomo'), 'characters/g8/atleta-uomo.glb');
  assert.equal(atletaCompleto('donna', 'media'), 'characters/g8/atleta-donna-media.glb');
  assert.equal(atletaCompleto('uomo', 'bassa'), 'characters/g8/atleta-uomo-bassa.glb');
});

test('G8 C1: il gioco non modifica la mesh (poseFix e bodyMask eliminati)', () => {
  for (const f of ['src/render/poseFix.ts', 'src/render/bodyMask.ts']) assert.equal(fs.existsSync(f), false, `${f} eliminato`);
  for (const f of ['src/render/human.ts', 'src/render/hands.ts', 'src/render/racket.ts', 'src/main.ts']) {
    const src = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(src, /poseFix|bodyMask|alignAthleteToSkeleton|maskBodyUnderClothes/, `${f} senza toppe sulla mesh`);
  }
});

test('G8 Fase 0: TAA spento finché mancano i vettori di movimento (SMAA al suo posto)', () => {
  assert.equal(TAA_MOTION_VECTORS_READY, false);
  const post = fs.readFileSync('src/render/post.ts', 'utf8');
  assert.match(post, /taaOn = q\.taa && aoOn && TAA_MOTION_VECTORS_READY/);
  assert.match(post, /smaaOn = aoOn && !taaOn/);
});

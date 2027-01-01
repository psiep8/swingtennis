// G8 — forme (shape key C3) e livelli di dettaglio (LOD) dell'atleta fatto in Blender.
// Le forme muovono tutte le parti (i vestiti seguono il corpo); i LOD hanno budget di triangoli e texture,
// lo stesso scheletro da 59 ossa e nessuna shape key.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { atletaCompleto, livelloAtleta } from '../src/render/parts.ts';
import { CASI, loadGlb, nomeParte, skinned } from './mpfbComune.ts';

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

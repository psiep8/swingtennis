import { readApp } from './sorgenti.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { VENUES } from '../src/render/venues/index.ts';
import { clubSize } from '../src/render/clubBowl.ts';

test('Circolo dei Pini conifers (29/12): three photo-scanned Poly Haven Fir Tree 01 variants, WebP + meshopt, real twig foliage', () => {
  const src = readFileSync('src/render/pines.ts', 'utf8');
  for (const f of ['fir-tree-a', 'fir-tree-b', 'fir-tree-c']) {
    const path = `public/models/nature/${f}.glb`;
    assert.ok(existsSync(path), `${path} exists`);
    const b = readFileSync(path);
    const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as {
      extensionsUsed?: string[];
      meshes: { primitives: { indices?: number; attributes: { POSITION: number } }[] }[];
      accessors: { count: number }[];
      materials: { name: string; alphaMode?: string; doubleSided?: boolean }[];
      images?: { mimeType?: string }[];
    };
    const ext = j.extensionsUsed ?? [];
    for (const e of ['EXT_meshopt_compression', 'EXT_texture_webp']) assert.ok(ext.includes(e), `${f}: ${e}`);
    let tris = 0;
    for (const m of j.meshes) for (const p of m.primitives) tris += j.accessors[p.indices ?? p.attributes.POSITION]!.count / 3;
    assert.ok(tris >= 8000, `${f}: ${Math.round(tris)} triangles (a real scanned tree, not a low-poly copy)`);
    // Poly Haven Fir Tree 01: 'twig' is the needle foliage, 'bark' / 'trunk' / 'dead_branches' the wood.
    const twig = j.materials.find((m) => m.name.includes('twig'));
    const bark = j.materials.find((m) => m.name.includes('bark') || m.name.includes('trunk'));
    assert.ok(twig && bark, `${f}: foliage and wood materials`);
    assert.ok((j.images ?? []).length >= 3, `${f}: photo textures`);
    // pines.ts must load every file so the asset diet test finds them used.
    assert.ok(src.includes(`${f}.glb`), `${f}.glb loaded by pines.ts`);
  }
  assert.ok(/twig|leaves/i.test(src) && src.includes("isLeaf = /twig|leaves/i.test"), 'pines.ts treats the twig material as foliage');
  // No EZ-Tree assets left.
  assert.ok(!src.includes('EZ-Tree (MIT'), 'old EZ-Tree conifers removed');
});

/** Spot list read through the module text: every spot line is `{ kind: 'a'|'b', x: .., z: .., h: .., yaw: .. }` (+ `, shadow: true`). */
function spots() {
  const src = readFileSync('src/render/pines.ts', 'utf8');
  return [...src.matchAll(/\{ kind: '(a|b|c)', x: (-?[\d.]+), z: (-?[\d.]+), h: ([\d.]+), yaw: ([-\d.]+)(?:, shadow: true)? \}/g)].map((m) => ({
    kind: m[1]!,
    x: Number(m[2]),
    z: Number(m[3]),
    h: Number(m[4]),
    shadow: m[0].includes('shadow: true'),
  }));
}

test('Circolo dei Pini pines: all stand outside the green club bowl, behind its walls, mixed kinds', () => {
  const list = spots();
  assert.ok(list.length >= 12, `${list.length} pines round the club`);
  const size = clubSize(VENUES.clay);
  assert.equal(VENUES.clay.plan, 'club');
  for (const s of list) {
    const outside = s.x > size.backX + 0.7 || s.x < -(size.nearX + 0.7) || Math.abs(s.z) > size.backZ + 0.7;
    assert.ok(outside, `pine at ${s.x}, ${s.z} stands outside the walls of the club bowl`);
    assert.ok(s.h >= 12 && s.h <= 26, `pine height ${s.h} m`);
  }
  assert.ok(list.some((s) => s.kind === 'a') && list.some((s) => s.kind === 'b') && list.some((s) => s.kind === 'c'), 'all three scanned tree variants are used');
  // Tall belt behind the far stand (with a gap in the middle for the sky and the sea) and rows along both long sides.
  assert.ok(list.filter((s) => s.x > size.backX + 2).length >= 5, 'far belt behind the far stand');
  assert.ok(list.filter((s) => s.z > size.backZ + 2).length >= 4, 'left side belt');
  assert.ok(list.filter((s) => s.z < -size.backZ - 2).length >= 4, 'right side belt');
});

test('Circolo dei Pini pines: only the +z side belt casts shadows, far pines are scenery', () => {
  const src = readFileSync('src/render/pines.ts', 'utf8');
  const list = spots();
  const size = clubSize(VENUES.clay);
  const casting = list.filter((s) => s.shadow);
  assert.ok(casting.length >= 4 && casting.length <= 8, `${casting.length} shadow-casting pines (only the near ones)`);
  assert.ok(casting.length < list.length - casting.length, 'most pines do not cast a shadow');
  // At least four casters on the left long side (+z), the side the afternoon sun shines from: their crowns shade the clay.
  assert.ok(casting.filter((s) => s.z > size.backZ + 2).length >= 4, 'left side belt behind the wall casts shadows on the clay');
  assert.ok(casting.every((s) => s.z > size.backZ + 2 && s.x > -size.backX && s.x < size.backX), 'casters stay in the +z side belt');
  // Right-side belt, far belt behind the stand and near-corner pines stay without shadow.
  assert.ok(list.filter((s) => s.z < -size.backZ - 2).every((s) => !s.shadow), 'right-side belt does not cast');
  assert.ok(list.filter((s) => s.x > size.backX + 8).every((s) => !s.shadow), 'pines behind the far stand do not cast');
  assert.ok(list.filter((s) => s.x < -(size.nearX + 1)).every((s) => !s.shadow), 'pines beside the near camera do not cast');
  // Casters and far pines are separate InstancedMeshes, so the shadow pass skips the far ones.
  assert.ok(src.includes("${cast ? 'cast' : 'far'}"), 'separate instanced meshes for casters and far pines');
  assert.ok(/im\.castShadow = cast;/.test(src), 'castShadow follows the spot group');
});
/** Triangles of a meshopt GLB (JSON chunk only), plus a check that it carries meshopt and WebP extensions. */
function glbTris(path: string, label: string): number {
  const b = readFileSync(path);
  const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as {
    extensionsUsed?: string[];
    accessors: { count: number }[];
    meshes: { primitives: { indices?: number; attributes: { POSITION: number } }[] }[];
  };
  for (const e of ['EXT_meshopt_compression', 'EXT_texture_webp']) assert.ok((j.extensionsUsed ?? []).includes(e), `${label}: ${e}`);
  let tris = 0;
  for (const m of j.meshes) for (const p of m.primitives) tris += j.accessors[p.indices ?? p.attributes.POSITION]!.count / 3;
  return tris;
}

test('Tree detail by quality tier (29/12 sera): full trees on alta/ultra, light GLBs (*-lo.glb) on bassa/media', async () => {
  const { treeDetailFor, registerTreeSet, setTreeDetail } = await import('../src/render/treeQuality.ts');
  assert.equal(treeDetailFor('bassa'), 'light');
  assert.equal(treeDetailFor('media'), 'light');
  assert.equal(treeDetailFor('alta'), 'full');
  assert.equal(treeDetailFor('ultra'), 'full');
  // Fresh registration starts light (the game starts at media).
  const set = { full: { visible: false }, light: { visible: false } };
  registerTreeSet(set);
  assert.deepEqual([set.full.visible, set.light.visible], [false, true]);
  setTreeDetail('alta');
  assert.deepEqual([set.full.visible, set.light.visible], [true, false]);
  setTreeDetail('media');
  assert.deepEqual([set.full.visible, set.light.visible], [false, true]);
  setTreeDetail('bassa');
  assert.deepEqual([set.full.visible, set.light.visible], [false, true]);
  setTreeDetail('ultra');
  assert.deepEqual([set.full.visible, set.light.visible], [true, false]);
  setTreeDetail('media');
  // Wiring: main.ts switches the set when quality changes; pines.ts and olives.ts load both sets and register them.
  assert.ok(readApp().includes('setTreeDetail(tier)'), 'main.ts calls setTreeDetail with the tier');
  const pines = readFileSync('src/render/pines.ts', 'utf8');
  const olives = readFileSync('src/render/olives.ts', 'utf8');
  assert.ok(pines.includes('registerTreeSet({ full, light })') && olives.includes('registerTreeSet({ full, light })'), 'both tree builders register full and light');
  // Light GLBs: same Poly Haven trees, meshopt + WebP, real scans, fewer triangles than the full ones.
  const pairs: [string, string][] = [
    ['fir-tree-a', 'src/render/pines.ts'], ['fir-tree-b', 'src/render/pines.ts'], ['fir-tree-c', 'src/render/pines.ts'],
    ['olive-tree', 'src/render/olives.ts'], ['tree-01', 'src/render/olives.ts'], ['tree-03', 'src/render/olives.ts'],
  ];
  for (const [f, file] of pairs) {
    const lo = `public/models/nature/${f}-lo.glb`;
    assert.ok(existsSync(lo), `${lo} exists`);
    assert.ok(readFileSync(file, 'utf8').includes(`${f}-lo.glb`), `${file} loads ${f}-lo.glb`);
    const fullT = glbTris(`public/models/nature/${f}.glb`, f);
    const loT = glbTris(lo, `${f}-lo`);
    assert.ok(loT >= 8000, `${f}-lo: ${Math.round(loT)} triangles (still a real scan)`);
    assert.ok(loT < fullT * 0.85, `${f}-lo: ${Math.round(loT)} triangles, fewer than the full ${Math.round(fullT)}`);
  }
});

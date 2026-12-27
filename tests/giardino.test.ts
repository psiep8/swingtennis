import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('Club del giardino backdrop (Tappa 8, 29/12): real Poly Haven trees, hazy hills, no white trees / peak mountains / fake villages', () => {
  const src = readFileSync('src/render/backdrop.ts', 'utf8');
  const i = src.indexOf("} else if (surface === 'grass') {");
  const j = src.indexOf('} else {\n    // Indoor, night:');
  assert.ok(i > 0 && j > i, 'grass branch found');
  const grass = src.slice(i, j);
  // Out: the white low-poly cypress belt, the pointed mountain range and the fake village clusters.
  for (const bad of ['mountains.glb', 'village.glb', 'tree.glb', 'treeBelt', 'hazeCopy(peaks']) {
    assert.ok(!grass.includes(bad), `grass backdrop has no ${bad}`);
  }
  assert.ok(!src.includes('function treeBelt'), 'old tinted tree belt helper removed');
  assert.ok(!existsSync('public/models/backdrop/mountains.glb'), 'pointed mountain model removed from the project');
  // In: real CC0 Poly Haven trees (the light GLBs, shared with the Circolo), with their own photo materials.
  for (const f of ['tree-01-lo.glb', 'tree-03-lo.glb', 'olive-tree-lo.glb', 'fir-tree-a-lo.glb', 'fir-tree-b-lo.glb']) {
    assert.ok(grass.includes(`nat('${f}')`), `grass backdrop loads ${f}`);
    assert.ok(existsSync(`public/models/nature/${f}`), `${f} exists`);
  }
  for (const g of ['grove(group, t01', 'grove(group, t03', 'grove(group, olive', 'grove(group, firA', 'grove(group, firB']) {
    assert.ok(grass.includes(g), `${g} placed`);
  }
  // Natural colours: the tree calls carry no flat hex tint (the old white 0xe8f0dc / 0xd6e6c6 belts are gone).
  assert.ok(!/grove\(group[^)]*0x[0-9a-f]{6}/i.test(grass), 'no flat white/coloured tint on the real trees');
  // Two rings of hills with haze: flat haze colour (opacity 0.97) + fog, near green and far pale blue.
  assert.ok(grass.includes("load('hills.glb')"), 'hills loaded');
  assert.ok(/hazeCopy\(hills, 7 \+ rnd\(\) \* 3, 0x8fb07c, 0\.97\)/.test(grass), 'near green hazy hills ring');
  assert.ok(/hazeCopy\(hills, 8 \+ rnd\(\) \* 4, 0x9cb9d2, 0\.97\)/.test(grass), 'far pale blue hazy hills ring, low and wide (no sharp peaks)');
  // Trees keep clear of the near camera axis and of the replay orbit corner.
  assert.ok(grass.includes('an > 2.8 && an < 3.48') && grass.includes('an > 3.4 && an < 4.35'), 'camera lines stay clear');
  // Photographed lawn: the outer meadow is the lawn photo with big soft patches (no flat green sheet).
  const nat = readFileSync('src/render/nature.ts', 'utf8');
  assert.ok(nat.includes('ground-lawn.glb') && nat.includes('meadowPatches(outer'), 'photographed lawn with big meadow patches');
  assert.ok(!nat.includes('0.2, 0.46, 0.26'), 'old pale outer lawn tint replaced');
});

test('Club del giardino club house (Tappa 9): real photo materials (stucco, slate, stone, painted timber), clock kept', () => {
  const club = readFileSync('src/render/club.ts', 'utf8');
  assert.ok(club.includes('loadPbrKinds(base, CLUB_KINDS)'), 'club.ts loads the club photo sets');
  for (const k of ['plaster', 'slate', 'stone', 'planks']) assert.ok(club.includes(`pbrMaterial(lib, '${k}'`), `photo material ${k}`);
  // Two painted-timber looks share the white planks photo: dark green trim and white boards.
  assert.equal((club.match(/pbrMaterial\(lib, 'planks'/g) ?? []).length, 2, 'green trim and white boards from the planks photo');
  assert.ok(club.includes('boxUV('), 'UVs projected in metres over the photos');
  assert.ok(club.includes("house.name = 'club-house'") && club.includes('mesh.name = `club-house-${bucket}`'), 'one mesh per material');
  assert.ok(!/vertexColors: true/.test(club), 'no flat vertex-coloured building any more');
  assert.ok(club.includes("clock.name = 'club-clock'"), 'clock dial kept');
  assert.ok(club.includes("bx(DX + 0.1, 0.9, DZ + 0.1, CX, 0.45, CZ, 'stone')"), 'sandstone block plinth');
  assert.ok(club.includes("bx(0.1, 2.5, 1.5, x0 - 0.03, 2.15, 4.2, 'trim')"), 'green timber door');
  assert.ok(club.includes("'glass'"), 'glass panes');
  const stands = readFileSync('src/render/stands.ts', 'utf8');
  assert.ok(stands.includes('await addClubhouse(court, base)') && stands.includes('await addHedges(court, base)'), 'stands.ts awaits both with the base path');
  assert.ok(stands.includes("from './hedges.ts'"), 'hedges live in hedges.ts');
});

test('Club del giardino hedges (Tappa 9): photo leaf core and real 3D sprig cards, no flat green boxes', () => {
  const h = readFileSync('src/render/hedges.ts', 'utf8');
  assert.ok(h.includes('hedgeleaf-color.webp') && h.includes('hedgeleaf-normal.webp'), 'foliage photo tile on the core');
  assert.ok(h.includes('hedgespray-color.webp'), 'spray atlas for the 3D cards');
  assert.ok(h.includes('new THREE.InstancedMesh(sprigGeometry(vi), mat, list.length)'), 'instanced sprig cards');
  assert.ok(/alphaTest: 0\.42/.test(h) && h.includes('side: THREE.DoubleSide'), 'alpha-cutout cards, both sides');
  assert.ok(h.includes('for (const row of [0.3, 0.56, 0.82])'), 'three rows of sprigs on the sides');
  assert.ok(h.includes('covered(blocks, b, x, z)'), 'no sprigs wasted inside overlapping blocks');
  assert.ok(!/vertexColors: true, roughness: 0\.95/.test(h), 'old single vertex-colour hedge material gone');
  const club = readFileSync('src/render/club.ts', 'utf8');
  assert.ok(!club.includes('addHedges'), 'old flat hedge builder removed from club.ts');
  for (const f of ['public/textures/hedgeleaf-color.webp', 'public/textures/hedgeleaf-normal.webp', 'public/textures/hedgespray-color.webp']) {
    assert.ok(existsSync(f), `${f} exists`);
    const b = readFileSync(f);
    assert.ok(b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP', `${f} is WebP`);
  }
  const sp = readFileSync('public/textures/hedgespray-color.webp');
  assert.ok(sp.includes(Buffer.from('ALPH')) || sp.includes(Buffer.from('VP8X')), 'spray atlas carries alpha');
});

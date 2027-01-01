import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { PARK_FAR, PARK_R, parkHeight } from '../src/render/parkland.ts';
import { nearVillage, VILLAGE_CHURCH, VILLAGE_HOUSES } from '../src/render/village.ts';
import { VENUES } from '../src/render/venues/index.ts';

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
  // Tappa 11: the flat haze rings of hills.glb (jagged pale cut-outs in front of the brown HDRI ground from above)
  // are replaced by one continuous parkland terrain with rolling hills and a little British village.
  assert.ok(!grass.includes('hills.glb') && !grass.includes('hazeCopy('), 'no flat haze cut-out hills in the grass backdrop');
  assert.ok(grass.includes('addParkland(group, base)') && grass.includes('addVillage(group, base)'), 'parkland hills and village added');
  const park = readFileSync('src/render/parkland.ts', 'utf8');
  assert.ok(park.includes('export function parkHeight') && park.includes('park-grass.webp'), 'continuous terrain with photo grass');
  const vg = readFileSync('src/render/village.ts', 'utf8');
  assert.ok(vg.includes('VILLAGE_HOUSES') && vg.includes('VILLAGE_CHURCH') && vg.includes('export async function addVillage'), 'village with houses and church');
  assert.ok(vg.includes('ConeGeometry') && vg.includes('CylinderGeometry'), 'spire and chimney pots');
  assert.ok(existsSync('public/textures/park-grass.webp'), 'park grass photo exists');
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
  assert.ok(/alphaTest: 0\.42/.test(h) && h.includes('side: THREE.FrontSide') && h.includes('doubled back to back'), 'alpha-cutout cards, doubled quads lit on both sides');
  assert.ok(h.includes('for (const row of [0.42, 0.68, 0.9])'), 'three rows of sprigs on the sides');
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

test('Club del giardino Tappa 11: compact clipped hedges, real 3D corner flowers, taller stands', () => {
  const h = readFileSync('src/render/hedges.ts', 'utf8');
  assert.ok(h.includes('const CORE_RADIUS = 0.36') && h.includes('0.058 * n'), 'lumpy compact core, irregular outline');
  assert.ok(h.includes('0.3 + rnd() * 0.12') && h.includes('0.32 + rnd() * 0.12'), 'short fringe tufts (0.30-0.44 m, was 0.60-0.84)');
  assert.ok(h.includes('base 22 cm inside the face') && h.includes('base 17 cm') === false, 'tufts start inside the hedge: only tips stand out');
  const f = readFileSync('src/render/flowers.ts', 'utf8');
  for (const file of ['flowers-celandine.glb', 'flowers-periwinkle.glb', 'flowers-gazania.glb']) {
    assert.ok(f.includes(file), `flowers.ts loads ${file}`);
    const p = `public/models/nature/${file}`;
    assert.ok(existsSync(p) && statSync(p).size < 200 * 1024, `${p} exists and is small`);
  }
  assert.ok(f.includes("group.name = 'club-corner-flowers'") && f.includes('InstancedMesh(part.geo, part.mat, list.length)'), 'instanced 3D flower meshes');
  assert.ok(f.includes("'flower-beds-soil'") && f.includes("'flower-beds-kerb'") && f.includes("'flower-beds-balls'"), 'soil bed, brick kerb, clipped box balls');
  const stands = readFileSync('src/render/stands.ts', 'utf8');
  assert.ok(stands.includes('await addCornerFlowers(court, base, pbr)'), 'stands.ts awaits the corner flower beds');
  for (const file of ['soil-color.webp', 'soil-normal.webp', 'soil-rough.webp']) assert.ok(existsSync(`public/textures/${file}`), `${file} exists`);
  assert.equal(VENUES.grass.left.rows, 12);
  assert.equal(VENUES.grass.right.rows, 11);
  assert.equal(VENUES.grass.far.rows, 10);
  assert.equal(VENUES.grass.near.rows, 6);
});

test('Club del giardino Tappa 12: lighter field and cottage trees keep the high tier at 55 fps without changing the look', () => {
  const src = readFileSync('src/render/backdrop.ts', 'utf8');
  const i = src.indexOf("} else if (surface === 'grass') {");
  const j = src.indexOf('} else {\n    // Indoor, night:');
  assert.ok(i > 0 && j > i, 'grass branch found');
  const grass = src.slice(i, j);
  assert.ok(grass.includes('Tappa 12: three olive trees only') && grass.includes('was every fifth cottage'), 'field trees and cottage trees reduced, noted in the code');
  assert.ok(grass.includes('for (let i = 0; i < 3; i++) {'), 'three field trees');
  assert.ok(grass.includes('if (i % 15 !== 0) return;') && !grass.includes('i % 5 !== 0'), 'a cottage garden tree every fifteenth house (was every fifth)');
  for (const keep of ['plant(43, 38, 28, 5.6, 8.6, 0.2);', 'plant(56, 50, 14, 4.8, 7.2, 0.1);', 'spots.olive.push({ x: 84, z: 12, h: 6.8, yaw: 1.2 });']) {
    assert.ok(grass.includes(keep), `kept: ${keep}`);
  }
});

test('Club del giardino: continuous parkland with low rolling downs (no tall horizon band), a British village fills the fields', () => {
  assert.ok(Math.abs(parkHeight(0, 0) + 0.15) < 1e-6, 'flat fields at the club');
  assert.equal(parkHeight(PARK_R * Math.cos(0.7), PARK_R * Math.sin(0.7)), -0.15, 'flat out to PARK_R');
  let minCrest = Infinity;
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    minCrest = Math.min(minCrest, parkHeight(Math.cos(a) * PARK_FAR, Math.sin(a) * PARK_FAR));
  }
  assert.ok(minCrest > 1 && minCrest < 10, `low rolling downs all round (min crest ${minCrest.toFixed(1)} m), never a tall wall/band`);
  assert.ok(parkHeight(PARK_FAR, 0) > parkHeight(PARK_R + 40, 0), 'downs rise smoothly beyond the fields');
  let maxCrest = 0;
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    maxCrest = Math.max(maxCrest, parkHeight(Math.cos(a) * PARK_FAR, Math.sin(a) * PARK_FAR));
  }
  assert.ok(maxCrest < 20, `downs stay low behind the stands (max crest ${maxCrest.toFixed(1)} m)`);
  assert.ok(VILLAGE_HOUSES.length >= 40, `${VILLAGE_HOUSES.length} cottages`);
  let minR = Infinity;
  for (const h of VILLAGE_HOUSES) minR = Math.min(minR, Math.hypot(h.x, h.z));
  assert.ok(minR > 80, 'houses stay clear of the club and its tree belt');
  for (const w of ['render', 'brick', 'stone']) assert.ok(VILLAGE_HOUSES.some((h) => h.wall === w), `${w} cottages`);
  for (const r of ['slate', 'tile']) assert.ok(VILLAGE_HOUSES.some((h) => h.roof === r), `${r} roofs`);
  assert.ok(VILLAGE_HOUSES.some((h) => h.storeys === 1) && VILLAGE_HOUSES.some((h) => h.storeys === 2), 'one and two storeys');
  const cr = Math.hypot(VILLAGE_CHURCH.x, VILLAGE_CHURCH.z);
  assert.ok(cr > 80 && cr < 100, 'village church inside the village ring');
  assert.ok(nearVillage(70, 4.2), 'driveway kept clear of trees');
  assert.ok(!nearVillage(-45, 0), 'near camera axis stays clear');
});

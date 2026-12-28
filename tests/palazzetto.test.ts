import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { VENUES } from '../src/render/venues/index.ts';
import { PALACE_KINDS, PBR_MAPS, pbrFile } from '../src/render/pbr.ts';
import { HALL_LAMPS, PA_SPOTS, X_NEAR, Y_RIDGE } from '../src/render/palaceHall.ts';
import { SUITE, suiteBand } from '../src/render/palaceSuites.ts';
import { CUBE, RING, TUN } from '../src/render/palace.ts';

const read = (p: string): string => readFileSync(p, 'utf8');

test('Palazzetto notturno (Tappa 13): three new CC0 photo sets on disk, loaded only for the hall', () => {
  assert.deepEqual(PALACE_KINDS, ['steel', 'roofdeck', 'fabric', 'planks'], 'steel, roof deck, fabric plus the existing planks');
  for (const k of ['steel', 'roofdeck', 'fabric'] as const) {
    for (const m of PBR_MAPS) {
      const f = `public/textures/${pbrFile(k, m)}`;
      assert.ok(existsSync(f), `${f} exists`);
      const head = readFileSync(f).toString('latin1', 0, 12);
      assert.ok(head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP', `${f} is a WebP`);
    }
  }
  const kit = read('src/render/palaceKit.ts');
  assert.ok(kit.includes('loadPbrKinds(base, PALACE_KINDS)'), 'the hall loads PALACE_KINDS on top of the bowl sets');
  const credits = read('assets/CREDITS.md');
  for (const s of ['Metal038', 'CorrugatedSteel009', 'Fabric066']) assert.ok(credits.includes(s), `${s} cited in assets/CREDITS.md`);
});

test('Palazzetto notturno: photo materials, no flat colours; one merged mesh per bucket', () => {
  const kit = read('src/render/palaceKit.ts');
  for (const f of ['src/render/palaceKit.ts', 'src/render/palaceHall.ts', 'src/render/palaceSuites.ts', 'src/render/palaceTunnel.ts']) {
    const src = read(f);
    assert.ok(!src.includes('vertexColors'), `${f}: no flat vertex colours`);
  }
  assert.ok(kit.includes('boxUV(') && kit.includes('mergeGeometries('), 'UVs in metres, buckets merged');
  for (const k of ['concrete', 'steel', 'darksteel'] as const) {
    assert.ok(kit.includes(`${k}: photoMatte(lib, `), `${k}: diffuse-only photo material`);
  }
  assert.ok(kit.includes('new THREE.MeshLambertMaterial') && kit.includes('map: set.map, normalMap: set.normalMap'), 'Lambert photo material with map and relief');
  assert.ok(kit.includes('roofdeck: new THREE.MeshBasicMaterial'), 'roof deck: unlit photo (no night HDRI glare)');
  for (const k of ['fabric', 'wood', 'carpet', 'guestA', 'guestB'] as const) assert.ok(kit.includes(`${k}: pbrMaterial(lib,`), `${k} photo material`);
  assert.ok(kit.includes('wood.emissive.setHex(0xffb070)') && kit.includes('wood.emissiveMap = wood.map') && kit.includes('wood.emissiveIntensity = 0.42'), 'warm self-glow on the suite wood');
  assert.ok(kit.includes('emissive: 0xffd08a, emissiveIntensity: 3.0') && kit.includes('emissive: 0xffb866, emissiveIntensity: 1.6') && kit.includes('emissive: 0x6fd8ff, emissiveIntensity: 1.8'), 'lamp, cove and LED emissives');
  assert.ok(kit.includes('opacity: 0.14') && kit.includes('export async function loadPalaceLib') && kit.includes('export class ArenaGeo'), 'glass and kit exports');
  const palace = read('src/render/palace.ts');
  assert.ok(palace.includes("export * from './palaceKit.ts'") && palace.includes('addPalaceHall(geo, info)') && palace.includes('addSuites(geo, spec)') && palace.includes("geo.build(court, mats, 'palace')"), 'palace.ts only assembles the buckets');
  const stands = read('src/render/stands.ts');
  assert.ok(stands.includes("if (lm.includes('palace')) await addPalace(court, spec, {") && stands.includes('}, base, pbr);') && stands.includes("if (lm.includes('tunnel')) await addTunnel(court, base, pbr);"), 'stands.ts builds the hall and the tunnel with photos');
  assert.ok(stands.includes("import { addTunnel } from './palaceTunnel.ts'"), 'tunnel built by palaceTunnel.ts');
});

test('Palazzetto notturno: 3D suites, ceiling lamps and PA clusters stay inside the hall shell', () => {
  const spec = VENUES.indoor;
  const b = suiteBand(spec);
  assert.ok(Math.abs(b.yB - 5.71) < 1e-9 && Math.abs(b.yT - 7.13) < 1e-9, 'suite glass band 5.71..7.13 m above the lower ring');
  assert.ok(Math.abs(b.offG - 8.76) < 1e-9 && Math.abs(b.offB - 9.45) < 1e-9, 'glass line at 8.76 m, wood back wall at 9.45 m');
  assert.equal(SUITE.depth, 0.69);
  assert.ok(b.offG > 8.5 && b.offB > 8.65 && b.offB < 9.5, 'room sits between the lower ring back wall (8.65) and the upper ring front wall (9.50)');
  assert.ok(b.yB > spec.wall.height + (spec.far.rows - 1) * spec.far.rise, 'glass starts above the lower ring top');
  const suites = read('src/render/palaceSuites.ts');
  for (const k of ['carpet', 'wood', 'darksteel', 'led', 'lit', 'lamp', 'guestA', 'guestB', 'skin']) assert.ok(suites.includes(`'${k}'`), `suite bucket ${k}`);
  assert.ok(suites.includes('new THREE.CapsuleGeometry') && suites.includes('new THREE.SphereGeometry') && suites.includes('new THREE.CylinderGeometry'), 'table, lamp, chairs and guests are 3D');
  assert.ok(suites.includes("loop('horseshoe', offG)"), 'suites follow the horseshoe edges');

  assert.equal(HALL_LAMPS.x.length, 12);
  assert.equal(HALL_LAMPS.z.length, 7);
  assert.equal(HALL_LAMPS.x.length * HALL_LAMPS.z.length, 84, '84 high-bay lamps');
  for (const x of HALL_LAMPS.x) assert.ok(x > X_NEAR + 5 && x < 37, `lamp column x=${x} inside the hall`);
  for (const z of HALL_LAMPS.z) assert.ok(Math.abs(z) <= 17, `lamp lane z=${z} near the ridge`);
  assert.ok(HALL_LAMPS.drop > 0.5 && HALL_LAMPS.drop < 2, 'lamps hang below the roof deck');
  assert.equal(Y_RIDGE, 18.4);
  const hall = read('src/render/palaceHall.ts');
  assert.ok(hall.includes('Y_RIDGE - Math.abs(z) * Math.tan(alpha)') && hall.includes('roof - HALL_LAMPS.drop'), 'lamps hang from the sloped roof deck');
  assert.ok(hall.includes('roofY(Math.abs(pz)) - 0.5') && hall.includes('CylinderGeometry(0.03, 0.03, y1 - y0'), 'PA rods reach the rafter');
  assert.deepEqual(PA_SPOTS, [[8.0, 8.6], [8.0, -8.6]]);
  assert.ok((8 + 16) % 6 === 0, 'PA clusters hang at a truss plane (x = 8)');
  assert.ok(hall.includes('for (const [px, pz] of PA_SPOTS)') && hall.includes("geo.bx('fabric', 0.95, 0.3, 0.05, px - 0.52, y, pz)"), 'fabric speaker grilles face the court');
  assert.ok(hall.includes('for (const y of [12.0, 13.6, 15.2])') && hall.includes("geo.bx('fabric', 0.14, 1.45, 2.6"), 'quilted acoustic panels on the far gable');
});

test('Palazzetto notturno: tunnel details, unchanged cube and ring, night city skyline and matte bowl', () => {
  assert.deepEqual(CUBE, { x: 1.0, y: 8.4, z: 0, h: 1.55 });
  assert.deepEqual(RING, { x: 1.0, y: 8.05, z: 0, rx: 4.6, rz: 3.3, h: 0.42 });
  assert.deepEqual(TUN, { mouth: -19.6, back: -27.6, hw: 2.2, h: 2.3 });
  const tun = read('src/render/palaceTunnel.ts');
  assert.ok(tun.includes('export async function addTunnel(court: THREE.Group, base: string, pbr: PbrLibrary)'), 'addTunnel exported');
  assert.ok(tun.includes("geo.build(court, mats, 'palace-tunnel')") && tun.includes("'palace-tunnel-sign'") && tun.includes("'palace-tunnel-exit'"), 'tunnel meshes and canvas sign/exit');
  for (const s of ['photo concrete walls', 'handrail', 'timber side door', 'electrical cabinet', 'corridor end', 'floor guide strip', 'ceiling strips']) {
    assert.ok(tun.toLowerCase().includes(s), `tunnel detail: ${s}`);
  }
  assert.ok(tun.includes("geo.bx('wood', 0.95, 1.95, 0.08") && tun.includes('darksteel') && tun.includes('roofdeck'), 'timber door, steel frames and corrugated roof');
  const backdrop = read('src/render/backdrop.ts');
  assert.ok(backdrop.includes('for (let i = 0; i < 18; i++)') && backdrop.includes('const r = 88 + rnd() * 24') && backdrop.includes('30 / (dim * (h / 50))'), 'indoor city ring pushed out to 88..112 m with 30 m footprints');
  assert.equal(VENUES.indoor.style.matte, true, 'indoor bowl shell is matte (no grazing glare)');
  const bowl = read('src/render/bowl.ts');
  assert.ok(bowl.includes('if (!st.matte || !set) return pbrMaterial') && bowl.includes('new THREE.MeshLambertMaterial({ color: new THREE.Color(color).multiplyScalar(gain), map: set.map, normalMap: set.normalMap'), 'matte photo shell in bowl.ts');
  assert.ok(VENUES.indoor.landmarks.includes('palace') && VENUES.indoor.landmarks.includes('tunnel'), 'palace and tunnel landmarks on indoor');
});

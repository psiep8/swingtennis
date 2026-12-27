import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { BOATS, ISLANDS, SEA, addSea, sailboat } from '../src/render/sea.ts';
import { GARDEN_TREES, OLIVE_SPOTS } from '../src/render/olives.ts';
import { VENUES } from '../src/render/venues/index.ts';
import { CLUB_BOWL, clubSize } from '../src/render/clubBowl.ts';

test('Circolo dei Pini sea: water from the coast to the horizon, boats and headlands on the water, terrace and cliff', () => {
  const g = addSea(new THREE.Group());
  assert.equal(g.name, 'sea');
  const water = g.getObjectByName('sea-water') as THREE.Mesh;
  assert.ok(water && water.isMesh, 'water mesh');
  const mat = water.material as THREE.MeshStandardMaterial;
  assert.equal(mat.fog, false, 'the sea carries its own haze: no scene fog');
  assert.ok(mat.normalMap && mat.vertexColors, 'swell normal map and vertex colours');
  water.geometry.computeBoundingBox();
  const bb = water.geometry.boundingBox!;
  assert.ok(Math.abs(bb.max.x - 600) < 1 && Math.abs(bb.min.x + 600) < 1, 'flat water reaches 600 m');
  assert.ok(bb.max.y < 0.5, 'low sea stays below the terrace');
  const bank = g.getObjectByName('sea-horizon') as THREE.Mesh;
  assert.ok(bank && (bank.material as THREE.MeshBasicMaterial).isMeshBasicMaterial, 'unlit horizon bank');
  bank.geometry.computeBoundingBox();
  const top = bank.geometry.boundingBox!.max.y;
  assert.ok(Math.abs(top - (SEA.level + 125)) < 1, `horizon bank top at ${top.toFixed(1)} m`);
  // From the court eye (1.62 m) the horizon bank peeks above the far stand top (5.4 m at 41 m = +5.3 deg).
  const el = (Math.atan((top - 1.62) / SEA.far) * 180) / Math.PI;
  assert.ok(el > 6.5 && el < 8.5, `bank elevation ${el.toFixed(2)} deg above the court horizon`);
  assert.ok(g.getObjectByName('sea-terrace') && g.getObjectByName('sea-cliff'), 'terrace lawn and cliff skirt');
  const boats = g.children.filter((c) => c.name === 'sea-boat');
  assert.equal(boats.length, BOATS.length);
  for (const b of BOATS) {
    const d = Math.hypot(b.x, b.z);
    assert.ok(d > SEA.coast + 60 && d < SEA.far - 150, `boat at ${d.toFixed(0)} m on open water`);
  }
  assert.ok(BOATS[0]!.x > 0 && BOATS[0]!.z > 0, 'the big boat sails on the right of the far view, like photo 02');
  for (const i of ISLANDS) assert.ok(i.r > 300 && i.r < SEA.far && i.h >= 10 && i.h <= 40, 'far low headlands on the horizon');
  let meshes = 0;
  sailboat().traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes++;
  });
  assert.equal(meshes, 5, 'boat: hull, cabin, mast, mainsail, jib');
});

test('Circolo dei Pini backdrop: sea all round, mainland hills, town and trees only on the west land side', () => {
  const src = readFileSync('src/render/backdrop.ts', 'utf8');
  const clay = src.slice(src.indexOf("} else if (surface === 'clay') {"), src.indexOf("} else if (surface === 'grass') {"));
  assert.ok(clay.includes('addSea(group)'), 'clay venue adds the sea');
  assert.ok(!src.includes('treeBelt(group, tree, rnd, 46'), 'old far tree belt in the sea removed');
  assert.ok(clay.includes("load('village.glb')") && clay.includes('hazeCopy(village'), 'small coastal town on the mainland');
  assert.ok(/140 \+ \(i \/ 8\) \* 80/.test(clay) && /138 \+ \(i \/ 15\) \* 84/.test(clay), 'hills and trees stay on the west land apron');
  // 29/12 (owner's photo): the 88 x 88 m clay square outside the club is gone — beyond the run-off only the green
  // terrace of sea.ts, out to the cliff and the sea.
  const nat = readFileSync('src/render/nature.ts', 'utf8');
  assert.ok(!nat.includes('addPlane(court, added, 88, 88'), 'no clay dirt square outside the club bowl');
  assert.ok(! nat.includes('const outer = clay.clone()'), 'no outer clay material');
});

test('Circolo dei Pini olives: real CC0 Poly Haven scan in the garden, outside the walls and inside the terrace', () => {
  const path = 'public/models/nature/olive-tree.glb';
  assert.ok(existsSync(path), 'olive-tree.glb exists');
  const b = readFileSync(path);
  const jl = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + jl).toString('utf8')) as {
    extensionsUsed?: string[];
    accessors: { count: number }[];
    meshes: { primitives: { indices?: number; attributes: { POSITION: number } }[] }[];
  };
  const ext = j.extensionsUsed ?? [];
  for (const e of ['EXT_meshopt_compression', 'EXT_texture_webp']) assert.ok(ext.includes(e), e);
  let tris = 0;
  for (const m of j.meshes) for (const p of m.primitives) tris += j.accessors[p.indices ?? p.attributes.POSITION]!.count / 3;
  assert.ok(tris >= 8000, `${Math.round(tris)} triangles: a real scan, not a low-poly copy`);
  const src = readFileSync('src/render/olives.ts', 'utf8');
  assert.ok(src.includes('olive-tree.glb') && src.includes('addOlives'), 'olives.ts loads the model');
  assert.ok(readFileSync('src/render/stands.ts', 'utf8').includes('addOlives(court, base)'), 'the clay venue calls addOlives');
  const size = clubSize(VENUES.clay);
  const wall = CLUB_BOWL.wallT;
  assert.ok(OLIVE_SPOTS.length >= 12, `${OLIVE_SPOTS.length} olive trees`);
  for (const s of OLIVE_SPOTS) {
    const outside = s.x > size.backX + wall + 0.1 || s.x < -(size.nearX + wall + 0.1) || Math.abs(s.z) > size.backZ + wall + 0.1;
    assert.ok(outside, `olive at ${s.x}, ${s.z} stands outside the bowl walls`);
    assert.ok(Math.hypot(s.x, s.z) < SEA.coast - 4, 'inside the green terrace, not in the sea');
    assert.ok(s.h >= 4.5 && s.h <= 8.5, `olive height ${s.h} m`);
    if (s.x < 0) assert.ok(Math.abs(s.z) > 7, 'no olive in the Lontana / TV sight corridor');
  }  // 29/12: the old painted cypresses and fan palms are gone: real Poly Haven GLBs (island trees 01 and 03) fill the garden.
  for (const [file, min] of [['public/models/nature/tree-01.glb', 8000], ['public/models/nature/tree-03.glb', 12000]] as const) {
    assert.ok(existsSync(file), `${file} exists`);
    const bb = readFileSync(file);
    const jj = JSON.parse(bb.subarray(20, 20 + bb.readUInt32LE(12)).toString('utf8')) as {
      extensionsUsed?: string[];
      accessors: { count: number }[];
      meshes: { primitives: { indices?: number; attributes: { POSITION: number } }[] }[];
    };
    for (const e of ['EXT_meshopt_compression', 'EXT_texture_webp']) assert.ok((jj.extensionsUsed ?? []).includes(e), `${file}: ${e}`);
    let tt = 0;
    for (const m of jj.meshes) for (const p of m.primitives) tt += jj.accessors[p.indices ?? p.attributes.POSITION]!.count / 3;
    assert.ok(tt >= min, `${file}: ${Math.round(tt)} triangles, a real scan`);
    assert.ok(src.includes(file.split('/').pop()!), `olives.ts loads ${file}`);
  }
  // 29/12 sera: light copies (*-lo.glb) for bassa/media, same trees with fewer triangles (treeQuality.ts).
  for (const f of ['olive-tree', 'tree-01', 'tree-03']) {
    assert.ok(src.includes(`${f}-lo.glb`), `olives.ts loads ${f}-lo.glb`);
    assert.ok(existsSync(`public/models/nature/${f}-lo.glb`), `${f}-lo.glb exists`);
  }
  assert.ok(src.includes('registerTreeSet'), 'olives.ts registers the full and light tree sets');
  assert.ok(GARDEN_TREES.length >= 24 && GARDEN_TREES.length <= 40, `${GARDEN_TREES.length} garden trees`);
  for (const s of GARDEN_TREES) {
    assert.ok(s.kind === 'b' || s.kind === 'c', 'kind b (tree-01) or c (tree-03)');
    const outside = s.x > size.backX + wall + 0.1 || s.x < -(size.nearX + wall + 0.1) || Math.abs(s.z) > size.backZ + wall + 0.1;
    assert.ok(outside, `garden tree at ${s.x}, ${s.z} stands outside the bowl walls`);
    assert.ok(Math.hypot(s.x, s.z) < SEA.coast - 4, 'inside the green terrace, not in the sea');
    assert.ok(s.h >= 7 && s.h <= 12, `garden tree height ${s.h} m`);
    if (s.x < 0) assert.ok(Math.abs(s.z) > 7, 'no garden tree in the Lontana / TV sight corridor');
  }
});

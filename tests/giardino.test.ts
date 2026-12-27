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

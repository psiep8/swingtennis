import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('cemento outdoor: riflessi, materiali e rigature rifiniti per riprese vicine e lontane (colore del campo invariato)', () => {
  const court = readFileSync('src/render/court.ts', 'utf8');
  const floor = readFileSync('src/render/floorDetail.ts', 'utf8');
  // The blue paint colour of the hard court must not change.
  assert.ok(court.includes("hard: { surround: '#8b5a4d', court: '#3c5f73', line: '#e9ece7', ground: 0x332823 }"), 'hard court paint colours unchanged');
  // 26/12 sera: painted acrylic under the evening floodlights — a soft clear coat that reflects the dusk sky and the
  // light banks at grazing angles (stands view and close view); the indoor glossy floor stays as it was.
  assert.ok(
    court.includes("? new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.9, metalness: 0, clearcoat: 0.58, clearcoatRoughness: 0.36, envMapIntensity: 3.0 })") && court.includes("surface === 'hard'") && court.includes(': new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0 });'),
    'hard floor: clear-coat sheen with sky and floodlight reflections',
  );
  assert.ok(court.includes("new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.7, metalness: 0, clearcoat: 0.16, clearcoatRoughness: 0.36, envMapIntensity: 1.0 })"), 'indoor floor material untouched');
  // Rubber scuffs: short brake streaks along the slide direction with a slight bend; the old curly arcs read as doodles.
  assert.ok(!court.includes('g.arc(px(x), py(z), len,') && court.includes('const bend = (rnd() - 0.5) * 0.22 * len; // slight bend, never a curl'), 'no curly scuff arcs any more');
  assert.ok(court.includes('const tilt = (rnd() - 0.5) * 0.35; // mostly across the court, like the shoe drag') && court.includes('g.quadraticCurveTo(px(x + bend * 0.4), py(z + bend), px(x + sdx), py(z + sdz));'), 'scuffs follow the shoe drag, short and faint');
  // Aggregate grain from the asphalt photo: stronger relief on the outdoor hard court only, so close views read acrylic.
  assert.ok(floor.includes("const n = surface === 'indoor' ? 0.08 : 0.32;"), 'hard: more aggregate relief from the asphalt photo; indoor unchanged');
  assert.ok(floor.includes("mat.roughness = surface === 'indoor' ? 0.82 : 1;"), 'hard roughness still driven by the asphalt photo (under the clear coat)');
});

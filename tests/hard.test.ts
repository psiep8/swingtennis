import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('cemento outdoor e indoor (28/12): superficie liscia senza rigature dipinte, riflessi morbidi, colore del campo invariato', () => {
  const court = readFileSync('src/render/court.ts', 'utf8');
  const floor = readFileSync('src/render/floorDetail.ts', 'utf8');
  // The paint colours of the two cement courts must not change (owner: campo colour is untouchable).
  assert.ok(court.includes("hard: { surround: '#8b5a4d', court: '#3c5f73', line: '#e9ece7', ground: 0x332823 }"), 'hard court paint colours unchanged');
  assert.ok(court.includes("indoor: { surround: '#252e40', court: '#343e4b', line: '#eef0f2', ground: 0x121826 }"), 'indoor court paint colours unchanged');
  // 28/12: softer clear coat on both cement floors (the old mirror coat read as a fake plastic film).
  assert.ok(court.includes("new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.82, metalness: 0, clearcoat: 0.08, clearcoatRoughness: 0.45, envMapIntensity: 0.6 })"), 'indoor floor: soft clear coat');
  assert.ok(court.includes("new THREE.MeshPhysicalMaterial({ map: tex, roughness: 1.0, metalness: 0, clearcoat: 0.26, clearcoatRoughness: 0.5, envMapIntensity: 1.2 })"), 'hard floor: soft clear coat');
  assert.ok(court.includes(": new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0 });"), 'clay / grass floor material unchanged');
  // No painted streaks, scuffs, mottle, sand grain, lint, panel seams or sheen on the canvas: it carries only the
  // paint, the surround and the white lines now (the photo asphalt base in floorDetail.ts carries the surface).
  for (const dead of [
    'quadraticCurveTo(px(x + bend',
    'for (let i = 0; i < 16000; i++)',
    'for (let i = 0; i < 260; i++)',
    'Faint lighter wear',
    'floor-panel seams',
    'Soft sheen in the middle',
    'Broad, soft tonal patches',
  ]) {
    assert.ok(!court.includes(dead), `painted fake detail removed: ${dead}`);
  }
  // Aggregate grain from the asphalt photo: stronger relief on the outdoor hard court only, so close views read acrylic.
  assert.ok(floor.includes("const n = surface === 'indoor' ? 0.08 : 0.32;"), 'hard: more aggregate relief from the asphalt photo');
  assert.ok(floor.includes("mat.roughness = surface === 'indoor' ? 0.82 : 1;"), 'hard roughness still driven by the asphalt photo (under the clear coat)');
  // 29/12 (owner's photos): the dark wavy patches of the asphalt photo must not be multiplied into the paint (they
  // read as dark streaks on the cement); the photo keeps only its relief and roughness maps. Live marks softer, the
  // ball bounce only a faint small dot.
  assert.ok(floor.includes('hook(mat, state, STATE_GAIN[surface]);'), 'state map hook without the photo albedo mix');
  assert.ok(!floor.includes('0.55 + lum * 0.95') && !floor.includes('float lum = dot(ph'), 'no photo luminance modulation on the paint');
  assert.ok(floor.includes('mat.normalMap = nor;') && floor.includes('mat.roughnessMap = rough;'), 'asphalt photo still gives aggregate relief and roughness');
  assert.ok(floor.includes("bounce: { radius: 0.12, strength: 0.7, paint: 0.07, rough: 0 }"), 'bounce mark faint and small');
  assert.ok(floor.includes('const STATE_GAIN = { hard: 1, indoor: 1.3 } as const;'), 'indoor state gain reduced (bounce marks were doubled there)');
});

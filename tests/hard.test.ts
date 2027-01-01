import { readApp } from './sorgenti.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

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
  // 29/12 (owner's photos) and Tappa 6 (28/12, "striature a terreno ancora presenti"): the asphalt photo is not
  // applied at all on the cement floors — no luminance mix, no normal map, no roughness map: even its relief and
  // sheen read as wavy dark streaks on hard and indoor. Only the painted canvas and the live state map remain;
  // the live marks stay soft, the ball bounce only a faint small dot.
  // 28/12 (owner: "striature su hard dopo che uno corre"): the state map is gone too on hard and indoor - no live
  assert.ok(!floor.includes('0.55 + lum * 0.95') && !floor.includes('float lum = dot(ph'), 'no photo luminance modulation on the paint');
  assert.ok(!floor.includes('normalMap') && !floor.includes('roughnessMap') && !floor.includes('tAsphalt') && !floor.includes('asphalt-diff') && !floor.includes('asphalt-nor') && !floor.includes('asphalt-rough'), 'no asphalt photo maps on the cement floor');
  assert.ok(!floor.includes('KTX2Loader'), 'no KTX2 photo loading for the cement floor');
  assert.ok(floor.includes('export function dressFloorDetail(court: THREE.Group, surface: SurfaceName): FloorDetail'), 'dressFloorDetail takes the court and the surface only');
  assert.ok(readApp().includes('const floorDetail = dressFloorDetail(court, surface);'), 'main.ts attaches the live state map directly');
  assert.ok(court.includes('no photo texture') && !court.includes('KTX2 asphalt photo base'), 'court.ts comments: paint, clear coat and state map only');
  // footfall, scuff or bounce marks that could read as streaks: the cement floor is only paint, lines and clear coat.
  assert.ok(!floor.includes('tState') && !floor.includes('StateMap') && !floor.includes('onBeforeCompile'), 'no state map shader on the cement floor');
});

test('pulizia 28/12: file KTX2 della foto asfalto e transcoder Basis rimossi, nessuno li usa più', () => {
  for (const f of [
    'public/textures/ground/asphalt-diff.ktx2',
    'public/textures/ground/asphalt-nor.ktx2',
    'public/textures/ground/asphalt-rough.ktx2',
    'public/basis/basis_transcoder.js',
    'public/basis/basis_transcoder.wasm',
  ]) {
    assert.ok(!existsSync(f), `${f} removed from the project`);
  }
  const pub = readdirSync('public', { recursive: true }).map(String);
  assert.ok(!pub.some((f) => f.toLowerCase().endsWith('.ktx2') || f.toLowerCase().includes('basis')), 'no KTX2 or Basis file left in public/');
  const code = readdirSync('src', { recursive: true }).map(String).filter((f) => f.endsWith('.ts')).map((f) => readFileSync(`src/${f}`, 'utf8')).join('\n');
  assert.ok(!/KTX2Loader|setTranscoderPath|basis_transcoder/.test(code), 'src/ does not use KTX2Loader or the Basis transcoder');
});

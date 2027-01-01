import { readApp } from './sorgenti.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('erba: manto florido all\'avvio, consumato ai fondocampi più lentamente della terra e mai resettato tra i set', () => {
  const nature = readFileSync('src/render/nature.ts', 'utf8');
  const court = readFileSync('src/render/court.ts', 'utf8');
  const fx = readFileSync('src/render/effects.ts', 'utf8');
  const mainTs = readApp();

  // Base lawn: the old Poly Haven "Leafy Grass" photo with its old colours (owner's review 27/12: the short-mown photo
  // trial Grass005/Grass008 was more saturated and less real, so it was dropped); the ×16 transform of gltfpack is
  // reset so the photo repeats once per 2 m tile and the wear mask reads metres.
  assert.ok(nature.includes("loadGround(loader, base, 'ground-lawn.glb')") && !nature.includes('ground-lawn-b.glb'), 'one lawn photo ground: the old Leafy Grass, no second photo');
  assert.ok(nature.includes('for (const t of [lawn.map, lawn.normalMap, lawn.roughnessMap, lawn.metalnessMap]) if (t) t.repeat.set(1, 1);'), 'lawn photo repeats once per 2 m tile and the wear mask reads metres');
  // 29/12 (Tappa 8): the outer lawn keeps the field's richer green (was pale 0.2, 0.46, 0.26) and gets big meadow patches
  // read from the lawn photo every 25 m, so the far plain reads as photographed grass, not a flat green sheet.
  assert.ok(nature.includes('field.color.setRGB(0.17, 0.6, 0.23);') && nature.includes('outer.color.setRGB(0.2, 0.5, 0.24);'), 'court green kept, outer lawn a little less dark');
  assert.ok(nature.includes('meadowPatches(outer, meadow);') && nature.includes('lawn-meadow') && nature.includes('const MEADOW_SCALE = TILE * 1.4 / 25;'), 'outer meadow modulated by big rotated patches of the lawn photo');
  // Tappa 10: the lawn photo is blended three times, with angles, sizes, offsets, meadow patches and wear noise
  // phase drawn again at every new set (setPattern).
  assert.ok(nature.includes('const GRASS_LAYERS = { mix: 0.45, mixC: 0.3 };') && nature.includes('vec2 lawnUvB = mat2(uLawnB.x, uLawnB.y, -uLawnB.y, uLawnB.x) * vMapUv * uLawnB.z + uLawnOffB;') && nature.includes('vec2 lawnUvC = mat2(uLawnC.x, uLawnC.y, -uLawnC.y, uLawnC.x) * vMapUv * uLawnC.z + uLawnOffC;') && nature.includes('diffuseColor *= mix(mix(lawnA, lawnB, ${GRASS_LAYERS.mix.toFixed(2)}), lawnC, ${GRASS_LAYERS.mixC.toFixed(2)});'), 'the same photo blended three times so the 2 m tile repeat breaks up, with per-set random angles and offsets');
  assert.ok(nature.includes('uniform vec4 uMeadowRot;\\nuniform float uMeadowScale;\\nuniform vec2 uMeadowOff;') && nature.includes('uMeadowRot.x, uMeadowRot.y, -uMeadowRot.y, uMeadowRot.x) * vMapUv) * uMeadowScale + uMeadowOff') && nature.includes('setMeadow(meadow, seed + 11, MEADOW_SCALE);') && nature.includes('export function grassPattern(seed: number): GrassPattern {'), 'meadow patches and grass blend re-drawn per set');
  // Wear shader on the swept lawn plane: lush rich green at wear 0; gentle wear at the baseline ends (paler yellow-green
  // blades, only a touch of earth in the strongest spots — owner's review 27/12: never heavy bare-soil patches).
  assert.ok(nature.includes('const GRASS_LOOK = { dryR: 1.3, dryG: 1.1, dryB: 0.6, dryAdd: [0.045, 0.045, 0.015], soil: [0.22, 0.18, 0.11], earth: 0.22, rich: [0.94, 1.06, 0.94] };'), 'gentle grass wear look constants');
  assert.ok(nature.includes('const grassWear = { value: 0 }; // surface wear 0..1: drives the lawn colour and the tufts (setWear)') && nature.includes('grassPatches(field, TILE, grassWear, pat);'), 'wear shader on the swept lawn plane');
  assert.ok(
    nature.includes('float dx = p.x - sign(p.x) * ${HALF_L.toFixed(3)};') && nature.includes('float along = dx > 0.0 ? exp(-dx * dx / 4.2) : exp(-dx * dx / 3.2);') && nature.includes('float across = exp(-lz * lz / 6.5) + 0.15 * exp(-(lz - 2.8) * (lz - 2.8) / 1.6);') && nature.includes('float base = along * across;') && nature.includes('return clamp(uGrassWear * (base * 1.25 + mid + net) * gn, 0.0, 1.0);'),
    'wear mask concentrated around both baseline ends (with a little at the centre and the net), softer than before',
  );
  assert.ok(nature.includes('diffuseColor.rgb *= mix(vec3(1.0), vec3(${GRASS_LOOK.rich.map((v) => v.toFixed(2)).join(\', \')}), 1.0 - uGrassWear);'), 'rich green at the start, fading as the match goes on');
  assert.ok(nature.includes('float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));') && nature.includes('vec3 dry = vec3(lum) * vec3(${GRASS_LOOK.dryR.toFixed(2)}, ${GRASS_LOOK.dryG.toFixed(2)}, ${GRASS_LOOK.dryB.toFixed(2)}) + vec3(${GRASS_LOOK.dryAdd.map((v) => v.toFixed(3)).join(\', \')});') && nature.includes('diffuseColor.rgb = mix(diffuseColor.rgb, dry, smoothstep(0.08, 0.92, wear) * 0.85);'), 'worn grass: paler blades that keep the photo grain (no flat painted patch)');
  assert.ok(nature.includes('smoothstep(0.86, 1.0, wear) * ${GRASS_LOOK.earth.toFixed(2)}') && !nature.includes('smoothstep(0.72, 1.0, wear) * 0.8'), 'bare earth only in the strongest spots, in small amounts (no heavy soil patches)');
  assert.ok(nature.includes('grassWear.value = Math.min(1, Math.max(0, w));'), 'NatureView.setWear drives the grass wear');
  // Tufts: the blades shrink and thin out where the grass is worn (same mask, vertex shader).
  assert.ok(nature.includes("mat.customProgramCacheKey = () => 'grass-tufts-wear';") && nature.includes('transformed.y *= 1.0 - 0.85 * gw;') && nature.includes('transformed.x *= 1.0 - 0.35 * gw;'), 'grass tufts shrink at the worn baselines');
  assert.ok(nature.includes('vec3 gp = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;') && nature.includes('float gw = grassWearAt(vec2(gp.x, gp.z));'), 'tuft wear from the instance position on the court');
  assert.ok(nature.includes('uniform float uGrassSeed;') && nature.includes('shader.uniforms.uGrassSeed = pat.uGrassSeed; // same wear-noise phase as the lawn plane') && nature.includes('+ 0.7 + uGrassSeed)') && nature.includes('+ 1.3 + uGrassSeed)'), 'wear noise phase shared by lawn plane and tufts, drawn per set');
  assert.ok(nature.includes('uLawnPatch: v4(r() * 360 * DEG, 0.6 + r() * 0.45), // 2.5-4 m dry/damp patches of the worn lawn, drawn per set') && nature.includes('diffuseColor.rgb *= 1.0 + 0.35 * uGrassWear * clamp(lawnMidLum / max(lawnBaseLum, 0.01) - 1.0, -0.5, 0.5);'), 'worn lawn gets mild dry/damp patches from a fourth sample rotated per set');
  assert.ok(!nature.includes('const wornAt = (x: number, z: number): boolean => {'), 'no static bare zones in the tuft placement any more: the start is lush');
  assert.ok(nature.includes("mat.customProgramCacheKey = () => 'grass-patches';"), 'single wear shader cache key');
  // Markings overlay: clearer mowing stripes (photo 06), no painted worn patches (the wear is live now).
  assert.ok(court.includes("i % 2 === 0 ? 'rgba(232,255,190,0.075)' : 'rgba(6,28,8,0.08)'"), 'clearer mowing stripes');
  assert.ok(!court.includes('rgba(150,124,70') && court.includes('no painted worn patches any more'), 'no static tan worn patches at the start');
  // Bounce on grass: the blades kicked up scale with the lush grass; a worn baseline kicks up soil instead.
  assert.ok(
    fx.includes('const blades = Math.round((3 + 9 * k) * lush);') && fx.includes('const specks = Math.round((1 + 2 * k) * (0.3 + 0.7 * surfaceWear));') && fx.includes('life: rnd(0.5, 0.85), s0: rnd(0.05, 0.08), s1: 0.025, g: -7.5, drag: 0.4,'),
    'grass bounce: tufts of blades when lush, fewer blades and more soil specks as the grass wears',
  );
  assert.ok(fx.includes('if (Math.random() < 0.5 * k * (0.15 + 0.85 * (1 - surfaceWear))) {'), 'slide on grass throws fewer blades on worn grass');
  assert.ok(fx.includes('setWear(w: number): void;') && fx.includes('surfaceWear = Math.min(1, Math.max(0, w));'), 'effects follow the surface wear');
  // Wear driver in main.ts: grass accumulates over the whole match (GRASS_WEAR, 40 points), only clay is reset by a set.
  assert.ok(mainTs.includes("const full = surface === 'clay' ? CLAY_WEAR.pointsFull : surface === 'grass' ? GRASS_WEAR.pointsFull : 0;"), 'clay 24 points, grass 40 points (slower), hard/indoor no wear');
  assert.ok(mainTs.includes("if (e.type === 'set' && surface === 'clay' && match.score.winner === null) {"), 'only clay is re-dragged between sets: grass keeps its wear');
  // Development helper (screenshots and checks): previewWear sets the points played and goes through applySurfaceWear.
  assert.ok(mainTs.includes('previewWear: (w: number) => {') && mainTs.includes('pointsPlayed = Math.round(Math.min(1, Math.max(0, w)) * full);'), 'dev previewWear uses the same wear path as the match');
});

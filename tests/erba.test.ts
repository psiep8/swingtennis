import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('erba: manto florido all\'avvio, consumato ai fondocampi più lentamente della terra e mai resettato tra i set', () => {
  const nature = readFileSync('src/render/nature.ts', 'utf8');
  const court = readFileSync('src/render/court.ts', 'utf8');
  const fx = readFileSync('src/render/effects.ts', 'utf8');
  const mainTs = readFileSync('src/main.ts', 'utf8');

  // 26/12 sera bug fix: the lawn GLB had the same 16x baked texture transform as the clay GLB; reset to one photo per tile.
  assert.ok(nature.includes('for (const t of [lawn.map, lawn.normalMap, lawn.roughnessMap, lawn.metalnessMap]) if (t) t.repeat.set(1, 1);'), 'lawn photo repeats once per 2 m tile and the wear mask reads metres, not 16x UVs');
  // Wear shader on the swept lawn plane: lush rich green at wear 0, dry straw then bare soil at the baseline ends.
  assert.ok(nature.includes('const GRASS_LOOK = { dryR: 4.2, dryG: 1.15, dryB: 0.4, dryAdd: [0.18, 0.13, 0.045], soil: [0.17, 0.12, 0.075], rich: [0.94, 1.06, 0.94] };'), 'grass look constants');
  assert.ok(nature.includes('const grassWear = { value: 0 }; // surface wear 0..1: drives the lawn colour and the tufts (setWear)') && nature.includes('grassPatches(field, TILE, grassWear);'), 'wear shader on the swept lawn plane');
  assert.ok(
    nature.includes('float dx = p.x - sign(p.x) * ${HALF_L.toFixed(3)};') && nature.includes('float along = dx > 0.0 ? exp(-dx * dx / 5.2) : exp(-dx * dx / 4.0);') && nature.includes('float base = along * across;') && nature.includes('return clamp(uGrassWear * (base * 1.9 + mid + net) * gn, 0.0, 1.0);'),
    'wear mask concentrated around both baseline ends (with a little at the centre and the net)',
  );
  assert.ok(nature.includes('diffuseColor.rgb *= mix(vec3(1.0), vec3(${GRASS_LOOK.rich.map((v) => v.toFixed(2)).join(\', \')}), 1.0 - uGrassWear);'), 'rich green at the start, fading as the match goes on');
  assert.ok(nature.includes('smoothstep(0.05, 0.95, wear)') && nature.includes('smoothstep(0.72, 1.0, wear) * 0.8'), 'worn grass: dry straw first, then bare soil in the strongest spots');
  assert.ok(nature.includes('grassWear.value = Math.min(1, Math.max(0, w));'), 'NatureView.setWear drives the grass wear');
  // Tufts: the blades shrink and thin out where the grass is worn (same mask, vertex shader).
  assert.ok(nature.includes("mat.customProgramCacheKey = () => 'grass-tufts-wear';") && nature.includes('transformed.y *= 1.0 - 0.85 * gw;') && nature.includes('transformed.x *= 1.0 - 0.35 * gw;'), 'grass tufts shrink at the worn baselines');
  assert.ok(nature.includes('vec3 gp = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;') && nature.includes('float gw = grassWearAt(vec2(gp.x, gp.z));'), 'tuft wear from the instance position on the court');
  assert.ok(!nature.includes('const wornAt = (x: number, z: number): boolean => {'), 'no static bare zones in the tuft placement any more: the start is lush');
  assert.ok(nature.includes('field.color.setRGB(0.17, 0.6, 0.23);'), 'richer, deeper lawn tint');
  // Less regular lawn: the same photo twice (plain tile + rotated, slightly larger copy), like the clay.
  assert.ok(nature.includes('const GRASS_LAYERS = { c: 0.5299, s: 0.8480, scale: 1.27, ox: 0.19, oy: 0.43, mix: 0.45 };') && nature.includes('diffuseColor *= mix(lawnA, lawnB, ${GRASS_LAYERS.mix.toFixed(2)});'), 'lawn photo blended twice so the 2 m tile repeat breaks up');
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
});

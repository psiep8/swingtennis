// UI-2 / AMB-1: the Gioca screen time-of-day choice changes sky, sun and key light coherently.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setSkyTime, skyFor, skySunDir, SKIES } from '../src/render/sky.ts';

test('cielo: momento della giornata (auto, giorno, tramonto, notte) sceglie cielo, sole e luce coerenti', () => {
  try {
    setSkyTime('auto');
    for (const s of ['hard', 'clay', 'grass', 'indoor'] as const) assert.equal(skyFor(s), SKIES[s], `auto keeps the venue sky on ${s}`);
    // Giorno: clear midday HDRI with a high sun on every venue.
    setSkyTime('giorno');
    for (const s of ['hard', 'clay', 'grass'] as const) {
      const spec = skyFor(s);
      assert.equal(spec.file, 'day.hdr');
      assert.equal(spec.mood, 'day');
      assert.ok(spec.sun !== null && spec.sun.elevation > 40, `${s}: high sun`);
      assert.equal(spec.key.source, 'sun');
      assert.ok(skySunDir(spec) !== null, `${s}: sun direction exists`);
      assert.equal(spec.veil, undefined, `${s}: no evening veil in daylight`);
      assert.equal(spec.fill, undefined, `${s}: no extra hemisphere fill in daylight`);
    }
    // Tramonto: warm afternoon HDRI, low sun, warm key.
    setSkyTime('tramonto');
    for (const s of ['hard', 'clay', 'grass'] as const) {
      const spec = skyFor(s);
      assert.equal(spec.file, 'afternoon.hdr');
      assert.equal(spec.mood, 'dusk');
      assert.ok(spec.sun !== null && spec.sun.elevation < 25, `${s}: low sun`);
      assert.equal(spec.key.source, 'sun');
      assert.ok(spec.key.intensity > 2);
      assert.equal(spec.fill, undefined, `${s}: no extra hemisphere fill at dusk`);
    }
    // Notte: night sky and floodlights outside; the indoor hall keeps its own lamps.
    setSkyTime('notte');
    for (const s of ['hard', 'clay', 'grass'] as const) {
      const spec = skyFor(s);
      assert.equal(spec.file, 'night.hdr');
      assert.equal(spec.sun, null);
      assert.equal(spec.mood, 'night');
      assert.equal(spec.key.source, 'floodlights');
      assert.ok(spec.key.intensity >= 0.05 && spec.key.intensity <= 0.6, `${s}: soft floodlit key; strong light comes from the tower SpotLights`);
      assert.ok(spec.environment > 0.05 && spec.environment <= 0.2, `${s}: controlled night ambient (${spec.environment})`);
      // Night lights the whole venue: the hemisphere fill is strong enough to read stands, trees and walls.
      assert.ok(spec.fill !== undefined && spec.fill.intensity >= 0.4 && spec.fill.intensity <= 0.8, `${s}: wide night fill`);
      assert.ok(spec.fill!.sky !== spec.fill!.ground, `${s}: cool sky / warmer ground hemispheres`);
      assert.ok(spec.background <= 0.16, `${s}: dark visible sky stays dark`);
    }
    assert.equal(skyFor('indoor').key.source, 'hall');
    // Shadow camera of the clay club is kept with any chosen sky.
    setSkyTime('giorno');
    assert.deepEqual(skyFor('clay').shadow, SKIES.clay.shadow);
    setSkyTime('notte');
    assert.deepEqual(skyFor('clay').shadow, SKIES.clay.shadow);
    // Indoor keeps the hall lamps but still changes the visible sky photo.
    setSkyTime('giorno');
    const indoor = skyFor('indoor');
    assert.equal(indoor.file, 'day.hdr');
    assert.equal(indoor.mood, 'day');
    assert.deepEqual(indoor.key, SKIES.indoor.key);
    assert.equal(indoor.environment, SKIES.indoor.environment);
    setSkyTime('notte');
    assert.equal(skyFor('indoor').mood, 'night');
    assert.equal(skyFor('indoor').key.source, 'hall');
  } finally {
    setSkyTime('auto');
  }
  assert.equal(skyFor('hard'), SKIES.hard, 'reset to auto');
});

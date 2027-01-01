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
      assert.ok(spec.sun !== null && spec.sun.elevation > 40, `${s}: high sun`);
      assert.equal(spec.key.source, 'sun');
      assert.ok(skySunDir(spec) !== null, `${s}: sun direction exists`);
      assert.equal(spec.veil, undefined, `${s}: no evening veil in daylight`);
    }
    // Tramonto: warm afternoon HDRI, low sun, warm key.
    setSkyTime('tramonto');
    for (const s of ['hard', 'clay', 'grass'] as const) {
      const spec = skyFor(s);
      assert.equal(spec.file, 'afternoon.hdr');
      assert.ok(spec.sun !== null && spec.sun.elevation < 25, `${s}: low sun`);
      assert.equal(spec.key.source, 'sun');
      assert.ok(spec.key.intensity > 2);
    }
    // Notte: night sky and floodlights outside; the indoor hall keeps its own lamps.
    setSkyTime('notte');
    for (const s of ['hard', 'clay', 'grass'] as const) {
      const spec = skyFor(s);
      assert.equal(spec.file, 'night.hdr');
      assert.equal(spec.sun, null);
      assert.equal(spec.key.source, 'floodlights');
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
    assert.deepEqual(indoor.key, SKIES.indoor.key);
  } finally {
    setSkyTime('auto');
  }
  assert.equal(skyFor('hard'), SKIES.hard, 'reset to auto');
});

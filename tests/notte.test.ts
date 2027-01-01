// AMB-1 in match: real night on every venue — starry sky even with clouds, strong floodlight key and visible
// lamp banks on all outdoor venues, indoor hall unchanged. Plus star dome data and wiring checks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setSkyTime, skyFor, SKIES } from '../src/render/sky.ts';
import { starFieldData } from '../src/render/stars.ts';

const read = (p: string): string => readFileSync(p, 'utf8');

test('night sky: stars above the horizon, deterministic, sizes and colours valid', () => {
  const a = starFieldData(160, 600);
  const b = starFieldData(160, 600);
  assert.deepEqual(a.positions, b.positions, 'same seed, same stars');
  assert.deepEqual(a.sizes, b.sizes);
  assert.equal(a.positions.length, 160 * 3);
  let minY = Infinity;
  let maxR = 0;
  for (let i = 0; i < a.count; i++) {
    const x = a.positions[i * 3]!, y = a.positions[i * 3 + 1]!, z = a.positions[i * 3 + 2]!;
    minY = Math.min(minY, y);
    maxR = Math.max(maxR, Math.hypot(x, y, z));
    assert.ok(a.sizes[i]! >= 1.8 && a.sizes[i]! <= 6.8, `star ${i}: size in range`);
    assert.ok(a.phases[i]! >= 0 && a.phases[i]! <= Math.PI * 2 + 1e-9);
    for (let c = 0; c < 3; c++) {
      const v = a.colors[i * 3 + c]!;
      assert.ok(v >= 0.6 && v <= 1.05, `star ${i}: colour channel ${c} in range (${v})`);
    }
  }
  assert.ok(minY > 0, 'all stars above the horizon (y > 0)');
  assert.ok(Math.abs(maxR - 600) < 1e-3, 'stars on a dome around the camera');
  // Default star count matches the exported dome: enough stars to read as a starry sky.
  assert.equal(starFieldData().count, 1500);
});

test('night lighting: strong cool floodlight key, low ambient, dark sky; indoor keeps its hall', () => {
  try {
    setSkyTime('notte');
    for (const s of ['hard', 'clay', 'grass'] as const) {
      const spec = skyFor(s);
      assert.equal(spec.mood, 'night', `${s}: night mood`);
      assert.equal(spec.key.source, 'floodlights', `${s}: floodlight key`);
      assert.ok(spec.key.intensity >= 0.05 && spec.key.intensity <= 0.4, `${s}: soft fill key (${spec.key.intensity})`);
      assert.ok(spec.environment <= 0.02, `${s}: low environment so the floodlit court stands out (${spec.environment})`);
      assert.ok(spec.background <= 0.16, `${s}: dark visible sky (${spec.background})`);
      assert.equal(spec.sun, null, `${s}: no sun at night`);
    }
    const indoor = skyFor('indoor');
    assert.deepEqual(indoor.key, SKIES.indoor.key, 'indoor hall keeps its lamps');
    assert.equal(indoor.exposure, SKIES.indoor.exposure);
    assert.equal(indoor.environment, SKIES.indoor.environment);
    assert.equal(indoor.fog, SKIES.indoor.fog);
    assert.equal(indoor.mood, 'night');
  } finally {
    setSkyTime('auto');
  }
});

test('night in match wiring: stars behind thin night clouds, lamp banks on all outdoor venues, no landmark change', () => {
  const game = read('src/app/game.ts');
  const sky = read('src/render/sky.ts');
  const dome = read('src/render/cloudDome.ts');
  const stars = read('src/render/stars.ts');
  const stands = read('src/render/stands.ts');
  const bowl = read('src/render/bowl.ts');
  const lights = read('src/render/floodlights.ts');
  assert.ok(sky.includes("mood: SkyMood = 'day' | 'dusk' | 'night'") || sky.includes("export type SkyMood = 'day' | 'dusk' | 'night';"), 'sky mood type');
  assert.ok(dome.includes("mood === 'night' ? 0.55") && dome.includes("mood === 'night'") && dome.includes('Moonlit clouds'), 'night clouds are thin and dark');
  assert.ok(!dome.includes("if (surface === 'hard') {\n    return { lit: [0.5, 0.27, 0.21]"), 'hard no longer forces dusk clouds for every time of day');
  assert.ok(stars.includes("mesh.name = 'night-stars'") && stars.includes('mesh.renderOrder = -20') && stars.includes('AdditiveBlending'), 'star dome named and drawn behind the clouds');
  assert.ok(game.includes('createStarField(stage)') && game.includes('starView.update(stage.camera, windT, skyNow.mood === \'night\')'), 'stars updated every frame only on night mood');
  assert.ok(game.includes('venueView.floodlights?.setNight(nightMood)') && game.includes('venueView.floodlights?.setNight(night)'), 'lamp banks follow the sky time in play and in the live preview');
  assert.ok(stands.includes("surface !== 'indoor' ? load(TOWER_FILE)"), 'all outdoor venues load the light towers');
  assert.ok(stands.includes('createFloodlightRig(court, bowl.towers, h)') && stands.includes('floodlights'), 'lamp banks built and exposed on the venue view');
  assert.ok(bowl.includes("if (plan !== 'horseshoe')") && !bowl.includes("if (spec.landmarks.includes('floodlights'))"), 'every outdoor bowl gets four tower spots; indoor none');
  assert.ok(lights.includes('setNight(v: boolean)') && lights.includes('floodlight-banks') && lights.includes('floodlight-housing'), 'light rig toggles lamps and halos');
  assert.ok(lights.includes('new THREE.SpotLight(') && lights.includes("spot.name = 'floodlight-spot'") && lights.includes('SPOT_INTENSITY = 2.4'), 'each tower throws a real spotlight on the court at night');
  assert.ok(lights.includes('lit.push(spot)'), 'spotlights switch on and off with the lamp banks');
  const club = read('src/render/clubBowl.ts');
  assert.ok(club.includes('const tx = backX + 2.2;') && club.includes('towers: [[-tx, -tz], [-tx, tz], [tx, -tz], [tx, tz]]'), 'clay club bowl has its four tower spots too');
  assert.ok(game.includes('applySkyPreview(c.timeOfDay)') && game.includes('setSkyTime(t)') && game.includes('applyVenue(stage, court, surface)'), 'live preview switches sky and lights');
});

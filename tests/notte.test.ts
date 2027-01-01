// AMB-1 in match: real night on every venue — real starry HDRI sky (4K pure-sky photo, no fake procedural stars),
// floodlit venue (wide soft fill plus tower SpotLights), visible lamp banks, dimmed crowd cards, clay sea fading
// into the night horizon and indoor hall unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { setSkyTime, skyFor, SKIES } from '../src/render/sky.ts';
import { SEA, addSea, setSeaMood } from '../src/render/sea.ts';
import * as THREE from 'three';

const read = (p: string): string => readFileSync(p, 'utf8');

test('night sky: real 4K moonlit starry HDRI (no procedural star overlay)', () => {
  const hdr = readFileSync('public/sky/night.hdr').subarray(0, 200).toString('latin1');
  const m = /-Y (\d+) \+X (\d+)/.exec(hdr);
  assert.ok(m, 'Radiance header with resolution');
  assert.equal(Number(m![1]), 2048, 'night HDRI 2048 rows');
  assert.equal(Number(m![2]), 4096, 'night HDRI 4096 columns (4K: real stars stay crisp)');
  assert.equal(SKIES.indoor.file, 'night.hdr');
  assert.equal(SKIES.indoor.source, 'kloppenheim_02_puresky');
  assert.ok(!existsSync('src/render/stars.ts'), 'fake procedural star field removed');
  const game = read('src/app/game.ts');
  assert.ok(!game.includes('createStarField') && !game.includes('starView'), 'no procedural stars drawn over the real sky');
});

test('night lighting: whole venue floodlit with wide fill, dark sky; indoor keeps its hall', () => {
  try {
    setSkyTime('notte');
    for (const s of ['hard', 'clay', 'grass'] as const) {
      const spec = skyFor(s);
      assert.equal(spec.mood, 'night', `${s}: night mood`);
      assert.equal(spec.key.source, 'floodlights', `${s}: floodlight key`);
      assert.ok(spec.key.intensity >= 0.05 && spec.key.intensity <= 0.6, `${s}: soft fill key (${spec.key.intensity})`);
      assert.ok(spec.environment > 0.05 && spec.environment <= 0.2, `${s}: controlled night environment (${spec.environment})`);
      assert.ok(spec.background >= 0.35 && spec.background <= 0.65, `${s}: real night HDRI bright enough for its real stars (${spec.background})`);
      assert.ok(spec.exposure > 0.5 && spec.exposure < 0.9, `${s}: night exposure does not wash out the lamp light`);
      assert.ok(spec.fill !== undefined, `${s}: hemisphere fill present`);
      assert.ok(spec.fill!.intensity >= 0.4 && spec.fill!.intensity <= 0.8, `${s}: wide fill lights the whole venue (${spec.fill!.intensity})`);
      assert.equal(spec.sun, null, `${s}: no sun at night`);
    }
    const indoor = skyFor('indoor');
    assert.deepEqual(indoor.key, SKIES.indoor.key, 'indoor hall keeps its lamps');
    assert.equal(indoor.exposure, SKIES.indoor.exposure);
    assert.equal(indoor.environment, SKIES.indoor.environment);
    assert.equal(indoor.fog, SKIES.indoor.fog);
    assert.equal(indoor.mood, 'night');
    assert.equal(indoor.fill, undefined, 'indoor keeps its own hall lighting without outdoor fill');
  } finally {
    setSkyTime('auto');
  }
});

test('clay sea at night: no horizon wall, islands and water follow the mood tint (no bright daylight band)', () => {
  const sea = addSea(new THREE.Group());
  assert.equal(sea.getObjectByName('sea-horizon'), undefined, 'no raised horizon bank any more');
  const luma = (c: THREE.Color): number => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  const island = sea.children.find((c) => c.name === 'sea-island') as THREE.Mesh | undefined;
  assert.ok(island, 'island exists');
  const iMat = island.material as THREE.MeshBasicMaterial;
  const water = sea.getObjectByName('sea-water') as THREE.Mesh;
  const wMat = water.material as THREE.MeshStandardMaterial;
  setSeaMood(sea, 'day');
  const dayL = luma(wMat.color);
  assert.deepEqual([wMat.color.r, wMat.color.g, wMat.color.b], [1, 1, 1], 'day starts untinted');
  setSeaMood(sea, 'night');
  assert.ok(dayL > luma(wMat.color) * 2 && wMat.color.b > wMat.color.r, 'night water is darker and cooler than day');
  assert.ok(luma(iMat.color) < 0.03, 'islands are dark headlands at night');
  setSeaMood(sea, 'dusk');
  assert.ok(wMat.color.r > wMat.color.b, 'dusk water turns warm (no cyan band at sunset)');
  setSeaMood(sea, 'day');
  assert.deepEqual([iMat.color.r, iMat.color.g, iMat.color.b], [new THREE.Color(0x93a8b6).r, new THREE.Color(0x93a8b6).g, new THREE.Color(0x93a8b6).b], 'day restores islands');
  assert.ok(Math.abs(SEA.far - 860) < 1, 'sea geometry unchanged');
});

test('night in match wiring: stars, wide fill, dimmed crowd, night horizon lights and lit club-house windows', () => {
  const game = read('src/app/game.ts');
  const sky = read('src/render/sky.ts');
  const stands = read('src/render/stands.ts');
  const bowl = read('src/render/bowl.ts');
  const lights = read('src/render/floodlights.ts');
  const venue = read('src/render/venue.ts');
  const crowd = read('src/render/crowd.ts');
  const stadium = read('src/render/stadium.ts');
  const backdrop = read('src/render/backdrop.ts');
  const sea = read('src/render/sea.ts');
  const ball = read('src/render/ball.ts');
  assert.ok(sky.includes("export type SkyMood = 'day' | 'dusk' | 'night';"), 'sky mood type');
  assert.ok(sky.includes("mesh.name = 'sky-hdri'") && sky.includes('equirectUv(uvH') === false && sky.includes('uvH') && sky.includes('uIntensity'), 'real photo sky dome with horizon clamp');
  assert.ok(!existsSync('src/render/cloudDome.ts') && !game.includes('createWeatherView'), 'fake procedural cloud dome removed: the sky is the real HDRI photo');
  assert.ok(game.includes('cloudShadows.update(weatherNow, cloudT, weatherSun)'), 'the cloud forecast still drives the ground cloud shadows');
  assert.ok(game.includes('venueView.floodlights?.setNight(nightMood)') && game.includes('venueView.floodlights?.setNight(night)'), 'lamp banks follow the sky time in play and in the live preview');
  assert.ok(venue.includes('hemi.color.setHex(sky.fill?.sky') && venue.includes('hemi.intensity = sky.fill?.intensity'), 'hemisphere light driven by the night fill');
  assert.ok(crowd.includes('setNight(on: boolean)') && crowd.includes("mat.color.copy(on ? nightCardColor : dayCardColor)"), 'unlit crowd cards dim at night');
  assert.ok(stadium.includes('setNight: crowd.setNight') && game.includes('stadiumView?.setNight(nightMood)') && game.includes('stadiumView?.setNight(night)'), 'stadium view follows the night mood in play and preview');
  assert.ok(backdrop.includes('export function setBackdropMood(scene: THREE.Scene, mood: SeaMood)') && backdrop.includes("lights.name = 'night-horizon-lights'") && backdrop.includes("o.name !== 'club-house-glass'"), 'backdrop mood switches night lights and club-house windows');
  assert.ok(backdrop.includes('new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0, transparent: true, opacity') && !backdrop.includes('Soft unlit clouds: flat haze colour'), 'hazy hills use a lit material instead of flat unlit colour');
  assert.ok(sea.includes('setSeaMood(sea: THREE.Object3D, mood: SeaMood)') && sea.includes('wMat.color.setRGB') && !sea.includes('sea-horizon'), 'clay sea water follows the sky mood, no horizon wall');
  assert.ok(game.includes('setBackdropMood(stage.scene, skyFor(surface).mood)') && game.includes('setBackdropMood(stage.scene, skyFor(surface).mood); // clay horizon'), 'backdrop mood wired at start and on live preview');
  assert.ok(stands.includes("surface !== 'indoor' ? load(TOWER_FILE)"), 'all outdoor venues load the light towers');
  assert.ok(stands.includes('createFloodlightRig(court, bowl.towers, h)') && stands.includes('floodlights'), 'lamp banks built and exposed on the venue view');
  assert.ok(bowl.includes("if (plan !== 'horseshoe')") && !bowl.includes("if (spec.landmarks.includes('floodlights'))"), 'every outdoor bowl gets four tower spots; indoor none');
  assert.ok(lights.includes('setNight(v: boolean)') && lights.includes('floodlight-banks') && lights.includes('floodlight-housing'), 'light rig toggles lamps and halos');
  assert.ok(lights.includes('new THREE.SpotLight(') && lights.includes("spot.name = 'floodlight-spot'") && lights.includes('SPOT_INTENSITY = 2.4'), 'each tower throws a real spotlight on the court at night');
  assert.ok(lights.includes('lit.push(spot)'), 'spotlights switch on and off with the lamp banks');
  const club = read('src/render/clubBowl.ts');
  assert.ok(club.includes('const tx = backX + 2.2;') && club.includes('towers: [[-tx, -tz], [-tx, tz], [tx, -tz], [tx, tz]]'), 'clay club bowl has its four tower spots too');
  assert.ok(game.includes('applySkyPreview(c.timeOfDay)') && game.includes('setSkyTime(t)') && game.includes('applyVenue(stage, court, surface)'), 'live preview switches sky and lights');
  assert.ok(ball.includes('setVisible(visible: boolean)') && ball.includes('setVisible(visible) {'), 'ball view can be hidden for the empty-venue menu clips');
});

test('menu clips and day thumbnails: empty unused venue (no players, ball, shadows or field indicators)', () => {
  for (const f of ['tools/menu-videos.mjs', 'tools/menu-shots.mjs']) {
    const src = read(f);
    assert.ok(src.includes('views.player.root.visible = false') || src.includes('views.player.root.visible = false'), `${f}: hides the player`);
    assert.ok(src.includes('views.ai.root.visible = false'), `${f}: hides the opponent`);
    assert.ok(src.includes('setVisible(false)') || src.includes('setVisible?.(false)'), `${f}: hides the ball`);
    assert.ok(src.includes('aimMark') && src.includes('contact-shadows'), `${f}: hides the aim mark and contact shadows`);
    assert.ok(src.includes('shotCues') && src.includes("show: false") && src.includes("reticle: { show: false }"), `${f}: hides timing ring, power arc and reticle`);
    assert.ok(src.includes("o.name === 'umpire'") && src.includes("startsWith('judge-')") && src.includes("'courtProp-ballkid-a'"), `${f}: hides umpire, line judges and ball kids on the unused court`);
  }
});

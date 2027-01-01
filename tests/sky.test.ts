import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { dirFromAzEl, SKIES, SKY_FRAGMENT, SKY_RADIUS, skyFor, toneMappingFor, type ToneName } from '../src/render/sky.ts';
import { boxUV, CLUB_KINDS, pbrFile, pbrMaterial, PBR_KINDS, PBR_MAPS, PBR_TILES, TARP_KINDS, type PbrLibrary } from '../src/render/pbr.ts';

const SURFACES = ['hard', 'clay', 'grass', 'indoor'] as const;

test('skies: one real pure-sky HDRI per venue in public/sky, 2K-4K Radiance files within the weight budget', () => {
  let total = 0;
  for (const s of SURFACES) {
    const sky = SKIES[s];
    assert.ok(sky.file.endsWith('.hdr'), `${s}: Radiance HDRI`);
    const path = `public/sky/${sky.file}`;
    assert.ok(existsSync(path), `${path} exists`);
    const b = statSync(path).size;
    assert.ok(b > 800 * 1024 && b <= 24 * 1024 * 1024, `${path}: ${Math.round(b / 1024)} KB (2K-4K pure-sky HDRI)`);
    total += b;
    assert.ok(sky.background >= 0.25 && sky.background <= 1.4, `${s}: background intensity (HDR sky photos need a low display gain)`);
    assert.ok(sky.environment >= 0.1 && sky.environment <= 1.2, `${s}: environment intensity`);
    assert.ok(sky.exposure >= 0.6 && sky.exposure <= 1.6, `${s}: exposure`);
    const maxFar = s === 'grass' ? 950 : 280; // Tappa 11: grass looks out to the village and the parkland hills
    assert.ok(sky.fogNear >= 30 && sky.fogFar <= maxFar && sky.fogNear < sky.fogFar, `${s}: fog range`);
    assert.ok(Number.isInteger(sky.fog) && sky.fog >= 0 && sky.fog <= 0xffffff, `${s}: fog colour`);
    assert.ok(Number.isFinite(sky.rotation), `${s}: rotation`);
  }
  assert.equal(skyFor('clay'), SKIES.clay);
  assert.equal(new Set(SURFACES.map((s) => SKIES[s].file)).size, 4, 'four different skies');
  // Real pure-sky photos: 2K day/sunset/dusk plus the 4K moonlit night (crisp real stars): budget 40 MB.
  assert.ok(total <= 40 * 1024 * 1024, `skies weigh ${(total / 1048576).toFixed(2)} MB (budget 40 MB)`);
  assert.equal(SKIES.grass.file, 'day.hdr');
  assert.equal(SKIES.clay.file, 'afternoon.hdr'); // Tappa 4: warm late afternoon replaces the Belfast sunset
  assert.equal(SKIES.hard.file, 'dusk.hdr');
  assert.equal(SKIES.indoor.file, 'night.hdr');
});

test('Tappa 1 light: tone mapping curve per venue and key light on the photo sun (grass, clay) or venue lamps', () => {
  const tones: Record<ToneName, THREE.ToneMapping> = {
    neutral: THREE.NeutralToneMapping,
    aces: THREE.ACESFilmicToneMapping,
    agx: THREE.AgXToneMapping,
  };
  for (const s of SURFACES) {
    const sky = SKIES[s];
    assert.ok(sky.toneMapping in tones, `${s}: known tone mapping name`);
    assert.equal(toneMappingFor(sky.toneMapping), tones[sky.toneMapping]);
    assert.ok(sky.key.azimuth >= 0 && sky.key.azimuth < 360, `${s}: key azimuth in degrees`);
    assert.ok(sky.key.elevation > 0 && sky.key.elevation < 90, `${s}: key elevation in degrees`);
    assert.ok(sky.key.distance >= 20 && sky.key.distance <= 80, `${s}: key light distance`);
    assert.ok(sky.key.intensity >= 1 && sky.key.intensity <= 5, `${s}: key intensity`);
    const d = dirFromAzEl(sky.key.azimuth, sky.key.elevation);
    assert.ok(Math.abs(Math.hypot(d[0], d[1], d[2]) - 1) < 1e-9, `${s}: key direction is a unit vector`);
  }
  // Outdoor sun venues: the key azimuth is the photo sun turned by the sky rotation (rotation about +y moves the
  // image sun azimuth by minus the rotation, in degrees); grass keeps the sun elevation, clay lifts it above the stands.
  for (const s of ['grass', 'clay'] as const) {
    const sky = SKIES[s];
    assert.ok(sky.sun, `${s}: photo sun measured`);
    assert.equal(sky.key.source, 'sun', `${s}: key is the photo sun`);
    const worldAz = sky.sun!.azimuth - (sky.rotation * 180) / Math.PI;
    const diff = ((((worldAz - sky.key.azimuth) % 360) + 540) % 360) - 180;
    assert.ok(Math.abs(diff) < 0.2, `${s}: key azimuth ${sky.key.azimuth} on the photo sun ${worldAz.toFixed(1)}`);
    assert.ok(sky.key.elevation >= sky.sun!.elevation - 0.1, `${s}: key not below the photo sun`);
  }
  assert.ok(Math.abs(SKIES.grass.key.elevation - SKIES.grass.sun!.elevation) < 0.2, 'grass: key elevation = photo sun elevation');
  assert.ok(SKIES.clay.key.elevation > SKIES.clay.sun!.elevation + 5, 'clay: low photo sun lifted so the wall and the pines do not shade the whole court');
  assert.ok(SKIES.clay.sun!.elevation >= 3 && SKIES.clay.sun!.elevation <= 10, 'clay: low sunset photo sun (measured 6 deg)');
  assert.ok(SKIES.clay.key.elevation >= 30 && SKIES.clay.key.elevation <= 45, 'clay: key sun 30-45 deg above the horizon (DOCUMENTO-REALTA § 1)');
  assert.ok(SKIES.clay.shadow && SKIES.clay.shadow.halfH > 28 && SKIES.clay.shadow.halfW >= 24, 'clay: shadow camera wide enough for the pines behind the long side stand');
  for (const s of ['hard', 'grass', 'indoor'] as const) assert.equal(SKIES[s].shadow, undefined, `${s}: default shadow frustum`);
  // Evening arena and closed hall: no sun in the photo, key from the floodlights / the overhead hall light.
  assert.equal(SKIES.hard.sun, null);
  assert.equal(SKIES.hard.key.source, 'floodlights');
  assert.equal(SKIES.indoor.sun, null);
  assert.equal(SKIES.indoor.key.source, 'hall');
});

test('real pure-sky photos: cumulus on grass, sunset on clay, brooding dusk on hard, real stars at night', () => {
  assert.equal(SKIES.grass.source, 'kloofendal_48d_partly_cloudy_puresky', 'grass: real partly cloudy pure-sky photo');
  assert.equal(SKIES.hard.source, 'table_mountain_1_puresky', 'hard: real dusk pure-sky photo');
  assert.equal(SKIES.clay.source, 'kloppenheim_06_puresky', 'clay: real sunset pure-sky photo');
  assert.equal(SKIES.indoor.source, 'kloppenheim_02_puresky', 'indoor: real moonlit starry pure-sky photo');
  // Hard: the light stays on the floodlights with low sky ambient, so the painted blue court keeps its colour.
  assert.equal(SKIES.hard.key.source, 'floodlights');
  assert.ok(SKIES.hard.environment <= 0.25, 'hard: low sky ambient so the blue court does not shift warm');
  // Grass: real midday cumulus photo, sun measured at 34.2 deg / 48.0 deg; key light on it.
  assert.ok(SKIES.grass.sun!.elevation > 44 && SKIES.grass.sun!.elevation < 52, 'grass: midday sun (measured 48.0 deg)');
  assert.ok(Math.abs(SKIES.grass.sun!.azimuth - 34.2) < 0.2, 'grass: photo sun azimuth measured 34.2 deg');
  const gAz = SKIES.grass.sun!.azimuth - (SKIES.grass.rotation * 180) / Math.PI;
  assert.ok(Math.abs(gAz - SKIES.grass.key.azimuth) < 0.2, 'grass: key azimuth on the real sky photo sun');
  assert.equal(SKIES.grass.file, 'day.hdr', 'grass loads public/sky/day.hdr (Kloofendal 48d Partly Cloudy Pure Sky)');
  // Hard: the photo sun break (azimuth 49.3 deg) turned +34.3 deg sits at world azimuth 15 deg, behind the far skyline.
  assert.ok(Math.abs(49.3 - (SKIES.hard.rotation * 180) / Math.PI - 15) < 0.2, 'hard: photo sun break aligned behind the far end');
  // Clay: the real sunset photo sun (azimuth 38.3 deg) turned -16.7 deg sits at world azimuth 55 deg.
  const cAz = SKIES.clay.sun!.azimuth - (SKIES.clay.rotation * 180) / Math.PI;
  assert.ok(Math.abs(cAz - SKIES.clay.key.azimuth) < 0.2, 'clay: key azimuth on the sunset photo sun');
  // No colour veil any more: the photo supplies its own real colours and clouds.
  const skySrc = readFileSync('src/render/sky.ts', 'utf8');
  assert.ok(!skySrc.includes('veiledSky') && !skySrc.includes('veil?:'), 'no baked colour veil on the real photo');
});

test('sky dome: real photo lookup with rotation, below-horizon clamp to the photo horizon (no mirrored sky band)', () => {
  assert.ok(SKY_FRAGMENT.includes('equirectUv(p)') && SKY_FRAGMENT.includes('equirectUv(hd'), 'equirectangular photo lookup');
  assert.ok(SKY_FRAGMENT.includes('uRot') && SKY_FRAGMENT.includes('uIntensity'), 'rotation and brightness uniforms');
  assert.ok(SKY_FRAGMENT.includes('smoothstep(-0.025, 0.015, el)') && SKY_FRAGMENT.includes('mix(texture2D(uMap, uvH)'), 'below the horizon the sample is clamped to the horizon haze');
  assert.ok(SKY_FRAGMENT.includes('#include <tonemapping_fragment>') && SKY_FRAGMENT.includes('#include <colorspace_fragment>'), 'tone mapping and colour space like the old background');
  assert.ok(SKY_RADIUS >= 500 && SKY_RADIUS < 900, 'dome inside the camera far plane and larger than the replay orbits');
  const skySrc = readFileSync('src/render/sky.ts', 'utf8');
  assert.ok(skySrc.includes("mesh.name = 'sky-hdri'") && skySrc.includes('scene.environment = hdr') && skySrc.includes('scene.environmentRotation.set(0, spec.rotation, 0)'), 'photo sky and environment light share the same photo and rotation');
});

test('MD 3.5 materials: concrete, brick and metal maps exist as 1K WebP and stay light', () => {
  let total = 0;
  for (const kind of PBR_KINDS) {
    const tile = PBR_TILES[kind];
    assert.ok(tile >= 0.9 && tile <= 3, `${kind}: tile size in metres`);
    for (const map of PBR_MAPS) {
      const path = `public/textures/${pbrFile(kind, map)}`;
      assert.ok(existsSync(path), `${path} exists`);
      const file = readFileSync(path);
      total += file.length;
      assert.ok(file.length > 5000 && file.length <= 400 * 1024, `${path}: ${Math.round(file.length / 1024)} KB`);
      const head = file.subarray(0, 12).toString('latin1');
      assert.ok(head.startsWith('RIFF') && head.includes('WEBP'), `${path}: WebP file`);
    }
  }
  assert.ok(total <= 1.6 * 1024 * 1024, `textures weigh ${(total / 1024).toFixed(0)} KB (budget 1.6 MB)`);
});

test('box projection UVs: continuous on a quad, metres over tile, flat surfaces use x/z and walls use y', () => {
  // A horizontal tread: 3 x 1.2 m at y = 2 m, two triangles.
  const tread = [0, 2, 0, 3, 2, 0, 3, 2, 1.2, 0, 2, 0, 3, 2, 1.2, 0, 2, 1.2];
  const uv = boxUV(tread, 1.5);
  assert.equal(uv.length, 12);
  const near = (got: ArrayLike<number>, want: number[], label: string): void => {
    assert.equal(got.length, want.length, label);
    for (let i = 0; i < want.length; i++) assert.ok(Math.abs(got[i]! - want[i]!) < 1e-6, `${label}: value ${i} = ${got[i]} (want ${want[i]})`);
  };
  near(uv.slice(0, 6), [0, 0, 2, 0, 2, 0.8], 'first triangle in tiles');
  near(uv.slice(6, 12), [0, 0, 2, 0.8, 0, 0.8], 'second triangle shares the corner UVs');
  // A wall along z at x = 4 m: u follows z, v follows height.
  const wall = [4, 0, 1, 4, 3, 1, 4, 0, 3];
  const w = boxUV(wall, 2);
  near(w, [0.5, 0, 0.5, 1.5, 1.5, 0], 'wall projection');
  for (const v of w) assert.ok(Number.isFinite(v));
});

test('pbrMaterial: flat venue colour without textures, tinted photo maps with normal and roughness when present', () => {
  const flat = pbrMaterial({}, 'concrete', { color: 0xb6c0ca, roughness: 0.9, side: THREE.DoubleSide });
  assert.equal(flat.map, null);
  assert.equal(flat.color.getHex(), 0xb6c0ca);
  assert.equal(flat.roughness, 0.9);
  assert.equal(flat.side, THREE.DoubleSide);
  const fake = (): THREE.DataTexture => new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  const lib: PbrLibrary = { brick: { map: fake(), normalMap: fake(), roughnessMap: fake() } };
  const mat = pbrMaterial(lib, 'brick', { color: 0x808080, roughness: 0.88, gain: 1.5, normal: 0.8 });
  assert.ok(mat.map && mat.normalMap && mat.roughnessMap, 'all three maps attached');
  assert.ok(mat.color.r > 0.3 && mat.color.r < 0.345, 'tint multiplied by gain (0.216 * 1.5)');
  assert.equal(mat.normalScale.x, 0.8);
  assert.equal(pbrMaterial(lib, 'concrete', { color: 0xffffff, roughness: 1 }).map, null, 'missing kind falls back to flat');
});

test('Club del giardino materials (Tappa 9): stucco, slate, stone and planks maps exist as 1K WebP and stay light', () => {
  assert.equal(PBR_KINDS.length, 3, 'the three shell kinds stay loaded for every venue');
  assert.deepEqual([...CLUB_KINDS].sort(), ['planks', 'plaster', 'slate', 'stone']);
  let total = 0;
  for (const kind of CLUB_KINDS) {
    const tile = PBR_TILES[kind];
    assert.ok(tile >= 0.9 && tile <= 3, `${kind}: tile size in metres`);
    for (const map of PBR_MAPS) {
      const path = `public/textures/${pbrFile(kind, map)}`;
      assert.ok(existsSync(path), `${path} exists`);
      const file = readFileSync(path);
      total += file.length;
      assert.ok(file.length > 5000 && file.length <= 400 * 1024, `${path}: ${Math.round(file.length / 1024)} KB`);
      const head = file.subarray(0, 12).toString('latin1');
      assert.ok(head.startsWith('RIFF') && head.includes('WEBP'), `${path}: WebP file`);
    }
  }
  assert.ok(total <= 1.5 * 1024 * 1024, `club textures weigh ${(total / 1024).toFixed(0)} KB (budget 1.5 MB)`);
});


test('teloni (Tappa 10): tela fotografata ambientCG Fabric030, tre mappe WebP leggere e caricate solo dai teloni', () => {
  assert.deepEqual([...TARP_KINDS], ['tarp']);
  assert.ok(PBR_TILES.tarp >= 0.15 && PBR_TILES.tarp <= 0.3, 'weave tile size in metres (fine canvas weave)');
  let total = 0;
  for (const map of PBR_MAPS) {
    const path = `public/textures/${pbrFile('tarp', map)}`;
    assert.ok(existsSync(path), `${path} exists`);
    const file = readFileSync(path);
    total += file.length;
    assert.ok(file.length > 5000 && file.length <= 400 * 1024, `${path}: ${Math.round(file.length / 1024)} KB`);
    const head = file.subarray(0, 12).toString('latin1');
    assert.ok(head.startsWith('RIFF') && head.includes('WEBP'), `${path}: WebP file`);
  }
  assert.ok(total <= 700 * 1024, `tarp textures weigh ${(total / 1024).toFixed(0)} KB (budget 700 KB)`);
  assert.ok(!PBR_KINDS.includes('tarp') && !CLUB_KINDS.includes('tarp'), 'not loaded by the shells or the club house: only by tarps.ts');
});

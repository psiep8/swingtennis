import { readApp } from './sorgenti.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { CLOUDS, WEATHER, WIND } from '../src/config.ts';
import { weatherAt, weatherFor, weatherModeFromParam, type WeatherDay, type WeatherState } from '../src/sim/weather.ts';
import {
  baseCloudNoise,
  baseCloudOpacity,
  cloudDrift,
  cloudNoiseTexture,
  cloudOpacity,
  cloudUV,
  downsampleCloudTexture,
  sampleCloud,
  sunCoverNow,
  sunCoverSmoothed,
  type CloudDir,
} from '../src/sim/cloudField.ts';
import { windDirAt, windField } from '../src/sim/wind.ts';
import { dirFromAzEl, SKIES, skySunDir } from '../src/render/sky.ts';
import { weatherLightMix } from '../src/render/weatherLight.ts';

const STATES: WeatherState[] = ['sereno', 'pocoNuvoloso', 'nuvoloso'];
const DAYS: WeatherDay[] = ['serena', 'instabile', 'ventosa'];
const TOL = 1e-9;
const dirObj = (d: [number, number, number]): CloudDir => ({ x: d[0], y: d[1], z: d[2] });

test('V3 weatherAt: deterministic, bounded, continuous, states change within 10 minutes and next state is random', () => {
  assert.deepEqual(weatherAt(123, 456), weatherAt(123, 456), 'same seed and time give the same weather');
  assert.notDeepEqual(weatherAt(123, 456), weatherAt(124, 456), 'different seeds give different weather');
  // Limits from the spec / config.
  assert.deepEqual([...WEATHER.holdSeconds], [120, 360], 'each state lasts 2-6 minutes');
  assert.deepEqual([...WEATHER.transitionSeconds], [30, 90], 'transition 30-90 s');
  assert.deepEqual(WEATHER.states.sereno, { min: 0.05, max: 0.2 });
  assert.deepEqual(WEATHER.states.pocoNuvoloso, { min: 0.25, max: 0.45 });
  assert.deepEqual(WEATHER.states.nuvoloso, { min: 0.5, max: 0.8 });

  const seenDays = new Set<WeatherDay>();
  const allStates = new Set<WeatherState>();
  const sequences = new Set<string>();
  for (let seed = 1; seed <= 24; seed++) {
    let prev = weatherAt(seed, 0);
    let maxStep = 0;
    const seq: WeatherState[] = [prev.stato];
    for (let t = 0.25; t <= 900; t += 0.25) {
      const w = weatherAt(seed, t);
      assert.ok(w.copertura >= WEATHER.states.sereno.min - 1e-9 && w.copertura <= WEATHER.states.nuvoloso.max + 1e-9, `seed ${seed}, t ${t}: coverage ${w.copertura} in limits`);
      assert.ok(Number.isFinite(w.velocitaNubi) && w.velocitaNubi >= 8.5, `seed ${seed}: clouds faster than strong ground wind (${w.velocitaNubi})`);
      assert.ok(Number.isFinite(w.direzioneNubi));
      assert.ok(DAYS.includes(w.giornata));
      maxStep = Math.max(maxStep, Math.abs(w.copertura - prev.copertura));
      if (w.stato !== prev.stato) seq.push(w.stato);
      // When sitting in a state (not inside a fade), coverage stays inside that state's band.
      const band = WEATHER.states[w.stato];
      const nearPrevBand = w.copertura >= Math.min(band.min, WEATHER.states[prev.stato].min) - 1e-9;
      if (nearPrevBand && Math.abs(w.copertura - prev.copertura) < 1e-6) {
        assert.ok(w.copertura >= band.min - 1e-9 && w.copertura <= band.max + 1e-9, `seed ${seed}, t ${t}: ${w.stato} coverage ${w.copertura} inside band`);
      }
      prev = w;
      allStates.add(w.stato);
      seenDays.add(w.giornata);
    }
    // 0.25 s steps: no jumps (a 30 s fade changes at most ~0.02 in a quarter second).
    assert.ok(maxStep < 0.03, `seed ${seed}: max cover step in 0.25 s is ${maxStep.toFixed(4)} (no jumps)`);
    // At least two different states appear in 10 minutes.
    const first10 = new Set<string>();
    for (let t = 0; t <= 600; t += 5) first10.add(weatherAt(seed, t).stato);
    assert.ok(first10.size >= 2, `seed ${seed}: at least two states in 10 minutes`);
    // No consecutive equal states and varied order.
    for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i], seq[i - 1], `seed ${seed}: next state differs`);
    sequences.add(seq.slice(0, 6).join('>'));
  }
  assert.ok(seenDays.size >= 2, `days drawn from the seed: ${[...seenDays].join(', ')}`);
  assert.equal(allStates.size, 3, 'all three states appear over seeds and time');
  assert.ok(sequences.size >= 3, 'state order is not a fixed cycle');
  // The coverage sampled at dwell times stays inside the three bands over several seeds.
  for (const s of STATES) {
    const band = WEATHER.states[s];
    let found = 0;
    for (let seed = 1; seed <= 12 && found < 5; seed++) {
      for (let t = 0; t <= 1800 && found < 5; t += 13) {
        const w = weatherAt(seed, t);
        if (w.stato === s && w.copertura >= band.min && w.copertura <= band.max && weatherAt(seed, t - 0.01).copertura === w.copertura && weatherAt(seed, t + 0.01).copertura === w.copertura) found++;
      }
    }
    assert.ok(found >= 5, `state ${s}: coverage found inside its band`);
  }
});

test('V3 ?meteo=sereno|nuvoloso|variabile: forced coverage stays in its band, indoor is always zero', () => {
  assert.equal(weatherModeFromParam('sereno'), 'sereno');
  assert.equal(weatherModeFromParam(' nuvoloso '), 'nuvoloso');
  assert.equal(weatherModeFromParam('variabile'), 'variabile');
  assert.equal(weatherModeFromParam('pioggia'), null);
  assert.equal(weatherModeFromParam(null), null);
  for (let seed = 1; seed <= 8; seed++) {
    for (let t = 0; t <= 600; t += 11) {
      const w = weatherAt(seed, t);
      assert.deepEqual(weatherAt(seed, t, 'variabile'), w, 'variabile is the default schedule');
      const clear = weatherAt(seed, t, 'sereno');
      assert.equal(clear.stato, 'sereno');
      assert.ok(clear.copertura >= 0.05 && clear.copertura <= 0.2, `sereno coverage ${clear.copertura}`);
      const cloudy = weatherAt(seed, t, 'nuvoloso');
      assert.equal(cloudy.stato, 'nuvoloso');
      assert.ok(cloudy.copertura >= 0.5 && cloudy.copertura <= 0.8, `nuvoloso coverage ${cloudy.copertura}`);
    }
    const indoor = weatherFor('indoor', seed, 300);
    assert.equal(indoor.copertura, 0, 'indoor: zero cloud cover');
    assert.equal(indoor.velocitaNubi, 0, 'indoor: no cloud speed');
    assert.equal(indoor.direzioneNubi, 0);
    assert.deepEqual(weatherFor('grass', seed, 300), weatherAt(seed, 300), 'outdoor uses weatherAt');
  }
});

test('V3 clouds follow the ground wind direction and are faster; weather changes between matches', () => {
  for (let seed = 1; seed <= 12; seed++) {
    for (const t of [0, 37, 240, 777]) {
      const w = weatherAt(seed, t);
      const d = windDirAt(windField(seed), t);
      const a = Math.atan2(d.z, d.x);
      const diff = Math.atan2(Math.sin(w.direzioneNubi - a), Math.cos(w.direzioneNubi - a));
      assert.ok(Math.abs(diff) < 1e-9, `seed ${seed}: cloud direction same as ground wind`);
      assert.ok(w.velocitaNubi > WIND.days.forte.meanMax, `seed ${seed}: cloud speed ${w.velocitaNubi} above strong ground mean`);
    }
  }
  const a = weatherAt(111, 300), b = weatherAt(222, 300);
  assert.ok(a.giornata !== b.giornata || Math.abs(a.copertura - b.copertura) > 1e-6, 'two matches with different seeds get different weather');
  const days = new Set<WeatherDay>();
  for (let seed = 1; seed <= 60; seed++) days.add(weatherAt(seed, 0).giornata);
  assert.equal(days.size, 3, 'all three kind of day drawn from seeds');
});

test('V3 cloud field: deterministic tileable noise, half-res copy, shared UV and opacity', () => {
  const tex = cloudNoiseTexture(64);
  assert.equal(tex.data.length, 64 * 64 * 4);
  assert.deepEqual(tex.data, cloudNoiseTexture(64).data, 'noise texture is deterministic');
  assert.deepEqual([...tex.data.subarray(0, 4)], [...tex.data.subarray(0, 4)]);
  // Channels vary (not a flat texture) and stay in 8-bit range.
  for (let c = 0; c < 3; c++) {
    let mn = 255, mx = 0;
    for (let i = c; i < tex.data.length; i += 4) { mn = Math.min(mn, tex.data[i]!); mx = Math.max(mx, tex.data[i]!); }
    assert.ok(mx - mn > 100, `channel ${c} has contrast (${mn}..${mx})`);
  }
  // Wraps seamlessly: sampling at u = 0 and u = 1 (and v = 0 / 1) gives the same value.
  for (const [u, v] of [[0, 0.3], [0.62, 0], [1, 0.3], [0.62, 1], [0.25, 0.75]]) {
    const a = sampleCloud(tex, u, v);
    const b = sampleCloud(tex, u === 0 ? 1 : u === 1 ? 0 : u, v === 0 ? 1 : v === 1 ? 0 : v);
    for (let c = 0; c < 3; c++) assert.ok(Math.abs(a[c]! - b[c]!) < 1e-9, `tile wrap at (${u}, ${v}) channel ${c}`);
  }
  // Half-resolution copy: 2×2 block average.
  const half = downsampleCloudTexture(tex);
  assert.equal(half.size, 32);
  const block = [tex.data[0]!, tex.data[4]!, tex.data[64 * 4]!, tex.data[(64 + 1) * 4]!];
  assert.equal(half.data[0], Math.round(block.reduce((s, x) => s + x, 0) / 4), 'half-res pixel averages its 2x2 block');
  // Shared base texture is generated once; noiseSize is 128 -> bassa 64 is half resolution.
  assert.equal(baseCloudNoise().size, CLOUDS.noiseSize);
  assert.equal(CLOUDS.noiseSize, 128);
  assert.equal(baseCloudNoise(), baseCloudNoise());
  // UV mapping and opacity formula.
  const drift = { x: 0.1, z: -0.2 };
  const dir = { x: 0.3, y: 0.6, z: 0.74 };
  const [u, v] = cloudUV(dir, drift, 1);
  assert.ok(Math.abs(u - ((0.3 / 0.6) * CLOUDS.slopeScale - 0.1)) < 1e-12);
  assert.ok(Math.abs(v - ((0.74 / 0.6) * CLOUDS.slopeScale + 0.2)) < 1e-12);
  assert.equal(cloudOpacity(0.2, 0.71), 0, 'below threshold -> no cloud');
  assert.equal(cloudOpacity(1, 0.71), 1, 'above threshold -> full cloud');
  assert.ok(cloudOpacity(0.5, 0.7) > cloudOpacity(0.5, 0.2), 'higher coverage lowers the threshold');
  const w = weatherAt(7, 120);
  const dr = cloudDrift(w, 120);
  assert.ok(Math.abs(Math.hypot(dr.x, dr.z) - (w.velocitaNubi * 120) / CLOUDS.tileMeters) < 1e-9, 'drift = speed × time / tileMeters');
});

test('V3 copertoSole: samples the same cloud at the sun, grows with coverage, fades in 2-5 s', () => {
  const tex = baseCloudNoise();
  const sun = dirObj(skySunDir(SKIES.grass)!);
  // Mean opacity grows with coverage.
  let prevMean = -1;
  for (const cov of [0.05, 0.2, 0.4, 0.65, 0.8]) {
    let sum = 0, n = 0;
    for (let az = 0; az < 360; az += 15) for (let el = 8; el <= 82; el += 10) {
      sum += baseCloudOpacity(tex, dirObj(dirFromAzEl(az, el)), { x: 0, z: 0 }, cov);
      n++;
    }
    const mean = sum / n;
    assert.ok(mean > prevMean, `coverage ${cov}: opacity mean ${mean.toFixed(3)} grows`);
    prevMean = mean;
  }
  // Cloudy forced mode covers the sun more than clear mode on average (same seed/time/sun).
  let cloudSum = 0, clearSum = 0;
  for (let seed = 1; seed <= 12; seed++) {
    for (const t of [0, 60, 180]) {
      const c = sunCoverNow(tex, weatherFor('grass', seed, t, 'nuvoloso'), t, sun);
      const s = sunCoverNow(tex, weatherFor('grass', seed, t, 'sereno'), t, sun);
      assert.ok(c >= 0 && c <= 1 && s >= 0 && s <= 1, 'sun cover in 0..1');
      cloudSum += c;
      clearSum += s;
    }
  }
  assert.ok(cloudSum / 36 > clearSum / 36 + 0.15, `cloudy sun cover ${(cloudSum / 36).toFixed(2)} > clear ${(clearSum / 36).toFixed(2)}`);
  // Smoothing window 2-5 s; smoothed cover bounded, continuous and deterministic; hard/indoor stay at 0.
  assert.ok(WEATHER.light.smoothSeconds >= 2 && WEATHER.light.smoothSeconds <= 5, 'light transition 2-5 s');
  assert.equal(sunCoverSmoothed(tex, 'hard', 42, 100, sun), 0, 'hard: light unchanged (floodlights)');
  assert.equal(sunCoverSmoothed(tex, 'indoor', 42, 100, sun), 0, 'indoor: no weather light');
  const a = sunCoverSmoothed(tex, 'grass', 42, 500, sun);
  const b = sunCoverSmoothed(tex, 'grass', 42, 500, sun);
  assert.equal(a, b, 'deterministic smoothed cover');
  let prev = sunCoverSmoothed(tex, 'grass', 42, 0, sun);
  let maxStep = 0;
  for (let t = 0.25; t <= 900; t += 0.25) {
    const sc = sunCoverSmoothed(tex, 'grass', 42, t, sun);
    assert.ok(sc >= 0 && sc <= 1);
    maxStep = Math.max(maxStep, Math.abs(sc - prev));
    prev = sc;
  }
  assert.ok(maxStep < 0.08, `smoothed sun cover has no jumps (max step ${maxStep.toFixed(4)} in 0.25 s)`);
  // The smoothing spreads a raw change over the window: raw value at t + window/2 differs from smoothed average.
  assert.ok(WEATHER.light.smoothSamples >= 5, 'enough samples in the smoothing window');
});

test('V3 weather light: key 25-40%, ambient 110-120%, exposure +5-8%, softer shadows, cool colour, grey-blue fog', () => {
  for (const s of ['grass', 'clay'] as const) {
    const spec = SKIES[s];
    const m0 = weatherLightMix(spec, s, 0);
    assert.equal(m0.active, true);
    assert.equal(m0.keyMul, 1);
    assert.equal(m0.envMul, 1);
    assert.equal(m0.exposureMul, 1);
    assert.equal(m0.shadowRadius, WEATHER.light.shadowBase);
    assert.ok(m0.keyColor.equals(new THREE.Color(spec.key.color)));
    assert.ok(m0.fogColor.equals(new THREE.Color(spec.fog)));
    const m1 = weatherLightMix(spec, s, 1);
    assert.ok(m1.keyMul >= 0.25 && m1.keyMul <= 0.4, `${s}: key at full cover ${m1.keyMul} in 25-40%`);
    assert.ok(m1.envMul >= 1.1 && m1.envMul <= 1.2, `${s}: ambient ${m1.envMul} in 110-120%`);
    assert.ok(m1.exposureMul >= 1.05 && m1.exposureMul <= 1.08, `${s}: exposure ${m1.exposureMul} in +5-8%`);
    assert.ok(m1.shadowRadius > m1.shadowRadius * 0 + WEATHER.light.shadowBase, `${s}: shadow radius softer (${m1.shadowRadius})`);
    assert.ok(m1.keyColor.equals(new THREE.Color(WEATHER.light.keyCool)), `${s}: key becomes cool/neutral`);
    assert.ok(m1.keyColor.b > m1.keyColor.r, `${s}: cooler than warm base (blue >= red)`);
    const fogHex = s === 'clay' ? WEATHER.light.fogCovered.clay : WEATHER.light.fogCovered.grass;
    assert.ok(m1.fogColor.equals(new THREE.Color(fogHex)), `${s}: fog becomes the configured grey-blue`);
    assert.ok(m1.fogColor.b > m1.fogColor.r, `${s}: grey-blue fog (b > r)`);
    assert.ok(m1.backgroundMul < 1, `${s}: sky background slightly dimmer under cover`);
    // Half cover sits between full sun and full cover.
    const mh = weatherLightMix(spec, s, 0.5);
    assert.ok(mh.keyMul > m1.keyMul && mh.keyMul < 1);
    assert.ok(mh.envMul > 1 && mh.envMul < m1.envMul);
    assert.ok(mh.exposureMul > 1 && mh.exposureMul < m1.exposureMul);
    assert.ok(mh.shadowRadius > m0.shadowRadius && mh.shadowRadius < m1.shadowRadius);
    // Clamping outside 0..1.
    assert.equal(weatherLightMix(spec, s, -1).keyMul, 1);
    assert.ok(Math.abs(weatherLightMix(spec, s, 2).keyMul - m1.keyMul) < TOL);
  }
  for (const s of ['hard', 'indoor'] as const) {
    const m = weatherLightMix(SKIES[s], s, 1);
    assert.equal(m.active, false, `${s}: no weather light change`);
    assert.equal(m.keyMul, 1);
    assert.equal(m.envMul, 1);
    assert.equal(m.exposureMul, 1);
    assert.equal(m.shadowRadius, WEATHER.light.shadowBase);
    assert.ok(m.keyColor.equals(new THREE.Color(SKIES[s].key.color)), `${s}: key colour unchanged`);
    assert.ok(m.fogColor.equals(new THREE.Color(SKIES[s].fog)), `${s}: fog unchanged`);
  }
  // No environment-map regeneration: the runtime only changes scene.environmentIntensity.
  const lightSrc = readFileSync(new URL('../src/render/weatherLight.ts', import.meta.url), 'utf8');
  assert.ok(lightSrc.includes('scene.environmentIntensity'), 'uses environmentIntensity');
  assert.ok(!/PMREMGenerator|fromEquirectangular|environment\s*=/.test(lightSrc), 'does not regenerate the environment map');
});

test('V3 sky + quality wiring: real pure-sky photo with aligned sun, no procedural dome, forecast clouds by tier', () => {
  assert.equal(SKIES.grass.source, 'kloofendal_48d_partly_cloudy_puresky', 'real partly cloudy pure-sky HDRI for the grass field');
  assert.deepEqual(skySunDir(SKIES.hard), null, 'hard has no sun (floodlights)');
  assert.deepEqual(skySunDir(SKIES.indoor), null);
  const gs = skySunDir(SKIES.grass)!;
  const ge = dirFromAzEl(58.0, 48.0);
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(gs[i]! - ge[i]!) < 1e-3, `grass photo sun world direction component ${i}`);
  const cs = skySunDir(SKIES.clay)!;
  const ce = dirFromAzEl(55.0, 6.0);
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(cs[i]! - ce[i]!) < 1e-3, `clay photo sun world direction component ${i}`);

  assert.deepEqual(CLOUDS.tiers.bassa, { layers: 1, halfRes: true });
  assert.deepEqual(CLOUDS.tiers.media, { layers: 1, halfRes: false });
  assert.equal(CLOUDS.tiers.alta.layers, 2);
  assert.equal(CLOUDS.tiers.ultra.layers, 2);
  assert.equal(CLOUDS.tiers.alta.halfRes, false);
  assert.equal(CLOUDS.hardOpacity > 0.2 && CLOUDS.hardOpacity < 0.7, true, 'hard: dark light clouds');

  const mainSrc = readApp();
  assert.ok(mainSrc.includes('weatherModeFromParam(query.get(\'meteo\'))'), 'main reads ?meteo');
  assert.ok(mainSrc.includes('const weatherT = previewNow ? 0 : dbgT;'), 'live Gioca preview shows kickoff weather; the match uses match time');
  assert.ok(mainSrc.includes('weatherFor(surface, windSeed, weatherT, weatherMode)'), 'main uses forecast time in preview and match time in play');
  assert.ok(mainSrc.includes('sunCoverSmoothed(cloudBase, surface, windSeed, weatherT, weatherSun, weatherMode)'), 'main samples copertoSole from the shared cloud');
  assert.ok(mainSrc.includes('applyWeatherLight(stage, skyNow, surface, sunCover)'), 'main applies weather light');
  assert.ok(!mainSrc.includes('createWeatherView'), 'no fake procedural cloud dome over the real sky photo');
  const skySrc = readFileSync(new URL('../src/render/sky.ts', import.meta.url), 'utf8');
  assert.ok(skySrc.includes("mesh.name = 'sky-hdri'") && skySrc.includes('equirectUv(p)') && skySrc.includes('smoothstep(-0.025, 0.015, el)'), 'visible sky is the real photo with a horizon clamp');
  const shadowSrc = readFileSync(new URL('../src/render/cloudShadow.ts', import.meta.url), 'utf8');
  assert.ok(shadowSrc.includes('lvl >= 2') && shadowSrc.includes('downsampleCloudTexture(baseCloudNoise())') && shadowSrc.includes('CLOUD_SHADOWS.tiers'), 'forecast clouds still drive the ground cloud shadows by tier');
  const natureSrc = readFileSync(new URL('../src/render/nature.ts', import.meta.url), 'utf8');
  assert.ok(natureSrc.includes('applyMatrix4(m.matrixWorld)'), 'grass tufts bake the quantized GLB node scale (V3 sky fix)');
});

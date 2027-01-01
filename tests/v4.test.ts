import { readApp } from './sorgenti.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { CLOUDS, CLOUD_SHADOWS, WEATHER } from '../src/config.ts';
import {
  baseCloudNoise,
  cloudDrift,
  cloudShade,
  cloudShadowOpacity,
  cloudShadowUV,
  downsampleCloudTexture,
  sampleCloud,
  type CloudDir,
} from '../src/sim/cloudField.ts';
import { weatherAt, weatherFor } from '../src/sim/weather.ts';
import { windDirAt, windField } from '../src/sim/wind.ts';
import { SKIES, skySunDir } from '../src/render/sky.ts';
import { weatherLightMix } from '../src/render/weatherLight.ts';
import {
  applyCloudShadow,
  cloudShadowActive,
  cloudShadowUniforms,
  createCloudShadows,
} from '../src/render/cloudShadow.ts';

const read = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const TOL = 1e-9;
const COURT_SPAN = 36; // m: court + run-off along the court (x -18..18)
const grassSun: CloudDir = (() => {
  const s = skySunDir(SKIES.grass)!;
  return { x: s[0], y: s[1], z: s[2] };
})();
const texHi = baseCloudNoise();
const texLo = downsampleCloudTexture(texHi);

test('V4 cloud shadows: config limits, quality tiers, no double darkening', () => {
  assert.deepEqual({ ...CLOUD_SHADOWS.tiers }, { bassa: 0, media: 1, alta: 2, ultra: 2 }, 'bassa off; media simple; alta/ultra full');
  const left = 1 - CLOUD_SHADOWS.maxDark;
  assert.ok(left >= 0.25 && left <= 0.4, `direct light left under a thick cloud ${left} in 25-40%`);
  assert.ok(Math.abs(left - WEATHER.light.keyMin) < 1e-12, 'same minimum as V3 key light (30%)');
  assert.equal(CLOUD_SHADOWS.planeHeight, CLOUDS.slopeScale * CLOUDS.tileMeters, 'shadow plane matches the cloud dome projection');
  assert.ok(CLOUD_SHADOWS.edgeSoftness > CLOUDS.softness, 'shadow penumbra is softer than the cloud edge in the sky');
  assert.ok(CLOUD_SHADOWS.minSunY > 0 && CLOUD_SHADOWS.minSunY < 0.2, 'low sun projection is limited');
});

test('V4 fix: cloud drift keeps a fixed heading and never swings sideways with the ground wind', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const f = windField(seed);
    const w = weatherAt(seed, 120);
    assert.ok(Math.abs(w.direzioneNubiBase - f.dir0) < 1e-12, `seed ${seed}: drift heading is the wind base direction`);
    // Ground wind direction still follows windDirAt (V3 behaviour kept).
    const d = windDirAt(f, 120);
    const ang = Math.atan2(d.z, d.x);
    const diff = Math.atan2(Math.sin(w.direzioneNubi - ang), Math.cos(w.direzioneNubi - ang));
    assert.ok(Math.abs(diff) < TOL, 'ground wind direction unchanged');
    let prev = cloudDrift(w, 0);
    for (let t = 0.1; t <= 900; t += 0.1) {
      const cur = cloudDrift(w, t);
      const vx = ((cur.x - prev.x) * CLOUDS.tileMeters) / 0.1;
      const vz = ((cur.z - prev.z) * CLOUDS.tileMeters) / 0.1;
      const speed = Math.hypot(vx, vz);
      assert.ok(Math.abs(speed - w.velocitaNubi) < 1e-5, `seed ${seed} t ${t.toFixed(1)}: drift speed ${speed} equals cloud speed ${w.velocitaNubi}`);
      const dir = Math.atan2(vz, vx);
      const dd = Math.atan2(Math.sin(dir - w.direzioneNubiBase), Math.cos(dir - w.direzioneNubiBase));
      assert.ok(Math.abs(dd) < 1e-5, `seed ${seed} t ${t.toFixed(1)}: drift moves along the fixed heading`);
      assert.ok(Math.abs(Math.hypot(cur.x, cur.z) - (w.velocitaNubi * t) / CLOUDS.tileMeters) < 1e-9, 'drift magnitude = speed × time / tile (V3 contract)');
      prev = cur;
    }
  }
});

test('V4 cloudShade: deterministic, in [1-maxDark, 1], same cloud field, moves with the clouds at cloud speed', () => {
  const w = weatherFor('grass', 5, 100, 'variabile');
  const a = cloudShade(texLo, w, 100, grassSun, 3, -2);
  assert.equal(a, cloudShade(texLo, w, 100, grassSun, 3, -2), 'deterministic');
  const wMix = weatherFor('grass', 1, 365, 'variabile');
  const values = new Set<number>();
  for (let x = -18; x <= 18; x += 3) for (let z = -9; z <= 9; z += 3) values.add(cloudShade(texLo, wMix, 365, grassSun, x, z));
  assert.ok(values.size > 5, `spatial variation: ${values.size} different shade values on the court`);
  assert.equal(cloudShade(texLo, w, 100, null, 3, -2), 1, 'no sun (hard/indoor): no cloud shadow');
  const indoor = weatherFor('indoor', 5, 100);
  assert.equal(cloudShade(texLo, indoor, 100, grassSun, 3, -2), 1, 'indoor: no cloud shadow');

  // UV formula and opacity mirror the shader constants.
  const drift = cloudDrift(w, 100);
  const uv = cloudShadowUV(3, -2, grassSun, drift);
  const h = CLOUD_SHADOWS.planeHeight;
  const sy = Math.max(grassSun.y, CLOUD_SHADOWS.minSunY);
  assert.ok(Math.abs(uv[0] - ((3 + (grassSun.x / sy) * h) / CLOUDS.tileMeters - drift.x)) < 1e-12);
  assert.ok(Math.abs(uv[1] - ((-2 + (grassSun.z / sy) * h) / CLOUDS.tileMeters - drift.z)) < 1e-12);
  for (const tex of [texHi, texLo]) {
    const n = sampleCloud(tex, uv[0], uv[1])[0];
    const expected = 1 - CLOUD_SHADOWS.maxDark * cloudShadowOpacity(n, w.copertura);
    assert.ok(Math.abs(cloudShade(tex, w, 100, grassSun, 3, -2) - expected) < 1e-12, 'cloudShade = 1 - maxDark × shadow opacity of the sampled cloud');
  }
  assert.equal(cloudShadowOpacity(0, 0.7), 0, 'no cloud -> no shadow');
  assert.equal(cloudShadowOpacity(1, 0.9), 1, 'thick cloud -> full shadow');

  // Sun-facing cloud shades the court origin: sun cover and ground shadow use the same UV at the origin.
  const wCovered = weatherFor('grass', 2, 20, 'nuvoloso');
  const originShade = cloudShade(texLo, wCovered, 20, grassSun, 0, 0);
  assert.ok(originShade < 0.5, `thick cloud over the sun shades the court origin (${originShade})`);

  // Advection: the pattern moves with the clouds at cloud speed along the fixed heading (edge across court in a few seconds).
  const dt = 2;
  const d0 = cloudDrift(w, 100);
  const d1 = cloudDrift(w, 100 + dt);
  const sx = (d1.x - d0.x) * CLOUDS.tileMeters;
  const sz = (d1.z - d0.z) * CLOUDS.tileMeters;
  assert.ok(Math.abs(Math.hypot(sx, sz) - w.velocitaNubi * dt) < 1e-6, 'pattern shift = cloud speed × time');
  for (const [x, z] of [[0, 0], [7.3, -4.1], [-12, 8]] as [number, number][]) {
    const before = cloudShade(texHi, w, 100, grassSun, x, z);
    const after = cloudShade(texHi, w, 100 + dt, grassSun, x + sx, z + sz);
    assert.ok(Math.abs(after - before) < TOL, 'shadow pattern is carried along with the clouds');
  }
  // Slowest clouds (10 m/s × 0.85, serena day): the edge crosses the whole 36 m court + run-off in under 5 s.
  const crossing = COURT_SPAN / (WEATHER.cloudSpeed.min * WEATHER.cloudSpeed.dayMul.serena);
  assert.ok(crossing < 5, `shadow edge crosses the court in ${crossing.toFixed(2)} s (a few seconds)`);
});

test('V4 cloudShade: visible shadow boundary on the court, smooth over time, clear day mostly lit, overcast mostly shaded', () => {
  // Mixed field: seed 1 at t = 365 s (poco nuvoloso, coverage 0.30) has lit and shaded spots on the court, with a
  // soft boundary in between.
  for (const [name, tex] of [['alta', texHi], ['media', texLo]] as const) {
    const w = weatherFor('grass', 1, 365, 'variabile');
    let lit = 0, dark = 0, mid = 0;
    for (let x = -18; x <= 18; x += 1.5) for (let z = -9; z <= 9; z += 1.5) {
      const s = cloudShade(tex, w, 365, grassSun, x, z);
      assert.ok(s >= 1 - CLOUD_SHADOWS.maxDark - 1e-9 && s <= 1 + 1e-9, `${name}: shade ${s} in limits`);
      if (s > 0.9) lit++;
      else if (s < 0.5) dark++;
      else mid++;
    }
    assert.ok(lit >= 10 && dark >= 10, `${name}: court has both sunlit (${lit}) and shaded (${dark}) points`);
    assert.ok(mid >= 20, `${name}: soft penumbra between sun and shade (${mid} points)`);
  }
  // Same weather over the whole field range: values stay inside limits.
  for (const mode of ['sereno', 'nuvoloso', 'variabile'] as const) {
    for (let seed = 1; seed <= 6; seed++) {
      for (let t = 0; t <= 600; t += 37) {
        const w = weatherFor('grass', seed, t, mode);
        for (const [x, z] of [[0, 0], [10, 5], [-15, -7]]) {
          const s = cloudShade(texLo, w, t, grassSun, x, z);
          assert.ok(s >= 1 - CLOUD_SHADOWS.maxDark - 1e-9 && s <= 1 + 1e-9, `${mode} seed ${seed} t ${t}: shade ${s}`);
        }
      }
    }
  }
  // No jumps: at most ~0.2 change in 0.1 s (edge crossing), and the pattern still moves calmly late in a match.
  let maxStep = 0, lateStep = 0, changesOverTime = 0;
  for (let seed = 1; seed <= 6; seed++) {
    let prev = cloudShade(texHi, weatherFor('grass', seed, 0, 'variabile'), 0, grassSun, 0, 0);
    const series: number[] = [prev];
    for (let t = 0.1; t <= 400; t += 0.1) {
      const w = weatherFor('grass', seed, t, 'variabile');
      const s = cloudShade(texHi, w, t, grassSun, 0, 0);
      maxStep = Math.max(maxStep, Math.abs(s - prev));
      prev = s;
      series.push(s);
    }
    for (let i = 30; i < series.length; i++) if (Math.abs(series[i]! - series[i - 30]!) > 0.2) changesOverTime++;
    for (let t = 400; t < 401; t += 0.1) {
      const a = cloudShade(texHi, weatherFor('grass', seed, t, 'variabile'), t, grassSun, 0, 0);
      const b = cloudShade(texHi, weatherFor('grass', seed, t + 0.1, 'variabile'), t + 0.1, grassSun, 0, 0);
      lateStep = Math.max(lateStep, Math.abs(b - a));
    }
  }
  assert.ok(maxStep < 0.35, `no shadow jumps: max change in 0.1 s is ${maxStep.toFixed(3)}`);
  assert.ok(changesOverTime > 50, 'shadows really pass over the court during a match');
  assert.ok(lateStep < 0.05, `after several minutes the shadow still moves calmly (max ${lateStep.toFixed(3)} in 0.1 s)`);

  // Clear vs overcast at the court centre (same seeds and times).
  for (const mode of ['sereno', 'nuvoloso'] as const) {
    let sum = 0, n = 0, mn = 1, mx = 0;
    for (let seed = 1; seed <= 12; seed++) for (let t = 0; t <= 300; t += 15) {
      const w = weatherFor('grass', seed, t, mode);
      const s = cloudShade(texLo, w, t, grassSun, 0, 0);
      sum += s; n++; mn = Math.min(mn, s); mx = Math.max(mx, s);
    }
    const mean = sum / n;
    if (mode === 'sereno') {
      assert.ok(mean > 0.9, `clear day: court mostly lit (mean ${mean.toFixed(3)})`);
    } else {
      assert.ok(mean < 0.8, `overcast: court often shaded (mean ${mean.toFixed(3)})`);
      assert.ok(mn < 0.35, `overcast: full cloud shadow reaches ${mn.toFixed(3)}`);
      assert.ok(mx > 0.95, 'broken clouds: sunny gaps still exist');
    }
  }
});

test('V4 weather light: with cloud shadows active the key light does not dim globally (no double darkening)', () => {
  for (const s of ['grass', 'clay'] as const) {
    const spec = SKIES[s];
    const global = weatherLightMix(spec, s, 1, false);
    const local = weatherLightMix(spec, s, 1, true);
    assert.ok(Math.abs(global.keyMul - WEATHER.light.keyMin) < 1e-12, `${s}: global fallback keeps V3 key minimum`);
    assert.equal(local.keyMul, 1, `${s}: key stays at 100% when the per-pixel shadow handles direct light`);
    // The rest of the covered-sun mood still changes smoothly with the cover.
    assert.equal(local.envMul, global.envMul);
    assert.equal(local.exposureMul, global.exposureMul);
    assert.equal(local.shadowRadius, global.shadowRadius);
    assert.equal(local.backgroundMul, global.backgroundMul);
    assert.ok(local.keyColor.equals(global.keyColor) && local.fogColor.equals(global.fogColor));
    assert.ok(local.envMul > 1.1 && local.exposureMul > 1.05 && local.shadowRadius > WEATHER.light.shadowBase);
    assert.equal(weatherLightMix(spec, s, 0.5, true).keyMul, 1, `${s}: no global dim at half cover either`);
  }
  for (const s of ['hard', 'indoor'] as const) {
    const m = weatherLightMix(SKIES[s], s, 1, true);
    assert.equal(m.active, false, `${s}: floodlights / hall never dimmed by clouds`);
    assert.equal(m.keyMul, 1);
  }
  const lightSrc = read('src/render/weatherLight.ts');
  assert.ok(lightSrc.includes('weatherLightMix(spec, surface, cover, cloudShadowActive())'), 'applyWeatherLight asks the cloud shadow helper');
  assert.ok(lightSrc.includes('cloudShadow ? 1 : lerp(1, L.keyMin, c)'), 'keyMul = 1 when cloud shadow is active');
  const mainSrc = readApp();
  assert.ok(mainSrc.includes('applyWeatherLight(stage, skyNow, surface, sunCover)'), 'main applies the light mix of the current sky');
  assert.ok(
    mainSrc.indexOf('cloudShadows.update(weatherNow, cloudT, weatherSun)') < mainSrc.indexOf('applyWeatherLight(stage, skyNow, surface, sunCover)'),
    'shadow uniforms updated before the light mix reads the active flag',
  );
});

type FakeShader = { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string };

test('V4 cloud shadow helper: concatenates existing onBeforeCompile hooks and scales ONLY direct light', () => {
  const mat = new THREE.MeshStandardMaterial();
  let oldCalls = 0;
  let prevHook: ((s: unknown, r: unknown) => void) | null = null;
  (mat as unknown as { onBeforeCompile: (s: FakeShader, r: unknown) => void }).onBeforeCompile = (shader) => {
    oldCalls++;
    shader.fragmentShader += '\n// old-hook (grass wear / clay patches / wind)';
  };
  const beforeKey = mat.customProgramCacheKey();
  prevHook = mat.onBeforeCompile as unknown as (s: unknown, r: unknown) => void;
  assert.equal(applyCloudShadow(mat), true, 'standard material patched');
  assert.equal(applyCloudShadow(mat), false, 'never patched twice');
  const shader: FakeShader = {
    uniforms: {},
    vertexShader: '#include <common>\nvoid main(){\n#include <worldpos_vertex>\n}',
    fragmentShader: '#include <common>\nvoid main(){\n#include <lights_fragment_end>\n}',
  };
  (mat.onBeforeCompile as unknown as (s: FakeShader, r: unknown) => void)(shader, null);
  assert.equal(oldCalls, 1, 'existing hook still runs');
  assert.ok(prevHook !== null);
  assert.ok(shader.fragmentShader.includes('// old-hook'), 'existing shader edits kept');
  assert.ok(shader.uniforms.uCloudShTex === cloudShadowUniforms.uCloudShTex, 'shared uniform objects (one update per frame)');
  assert.ok(shader.uniforms.uCloudShStrength === cloudShadowUniforms.uCloudShStrength);
  const vsrc = shader.vertexShader;
  const fsrc = shader.fragmentShader;
  assert.ok(vsrc.includes('varying vec3 vCloudWPos'), 'world position varying declared');
  assert.ok(vsrc.includes('vCloudWPos = (modelMatrix * cwCloud).xyz;'), 'world position written after worldpos_vertex');
  assert.ok(vsrc.indexOf('vCloudWPos =') > vsrc.indexOf('#include <worldpos_vertex>'));
  assert.ok(fsrc.includes('float cloudShadeAt(vec3 wp)'), 'shadow function injected');
  assert.ok(fsrc.includes('reflectedLight.directDiffuse *= cloudSh'), 'direct diffuse scaled');
  assert.ok(fsrc.includes('reflectedLight.directSpecular *= cloudSh'), 'direct specular scaled');
  assert.ok(!/reflectedLight\.indirect(Diffuse|Specular)\s*\*=/.test(fsrc), 'indirect (ambient) light untouched');
  const key = mat.customProgramCacheKey();
  assert.ok(key.includes(beforeKey) && key.includes('cloud-shadow-1'), 'program cache key combined with the old one');

  // Only lit standard/physical materials; basic / unlit materials are skipped.
  assert.equal(applyCloudShadow(new THREE.MeshBasicMaterial()), false, 'basic material skipped');
  const phys = new THREE.MeshPhysicalMaterial();
  assert.equal(applyCloudShadow(phys), true, 'physical material (grass/clay surface) patched');

  // The injected GLSL mirrors the pure formulas and handles instancing / batching / skinning (world position after transformed).
  for (const token of ['uCloudShTex', 'uCloudShDrift', 'uCloudShSun', 'uCloudShCoverage', 'uCloudShStrength', 'texture2D(uCloudShTex, shUv).r',
    `* ${CLOUD_SHADOWS.planeHeight}`, `/ ${CLOUDS.tileMeters}.0 - uCloudShDrift`, `mix(${CLOUDS.thresholdClear}, ${CLOUDS.thresholdCovered}, clamp(uCloudShCoverage`, `1.0 - ${CLOUD_SHADOWS.maxDark} *`,
    `shLo = shTh + ${CLOUDS.softness * 0.5} - ${CLOUD_SHADOWS.edgeSoftness * 0.5}`, `(shN - shLo) / ${CLOUD_SHADOWS.edgeSoftness}`, 'shOp = shU * shU * (3.0 - 2.0 * shU)']) {
    assert.ok(fsrc.includes(token), `fragment shader contains ${token}`);
  }
  assert.ok(!/\/\s*\d+(?![\d.])/.test(fsrc), 'no integer literal divisors: GLSL needs floats (e.g. / 950.0)');
  for (const token of ['transformed', 'USE_BATCHING', 'batchingMatrix', 'USE_INSTANCING', 'instanceMatrix', 'modelMatrix']) {
    assert.ok(vsrc.includes(token), `vertex shader contains ${token}`);
  }
  assert.ok(fsrc.includes('if (uCloudShStrength > 0.001)'), 'sampling skipped when offline (bassa)');
  assert.ok(!fsrc.includes('indirect'), 'ambient light stays out of the shadow code');

  const src = read('src/render/cloudShadow.ts');
  assert.ok(src.includes('const prev = mat.onBeforeCompile'), 'old hook saved');
  assert.ok(src.includes("if (prev) prev.call(mat, shader, renderer)"), 'old hook called');
  assert.ok(src.includes("customProgramCacheKey = () => `${prevKey}|cloud-shadow-1`"), 'cache key concatenated');
  assert.ok(src.includes(".replace('#include <worldpos_vertex>'"), 'vertex anchored after worldpos_vertex');
  assert.ok(src.includes(".replace('#include <lights_fragment_end>'"), 'fragment anchored after lights_fragment_end');
  assert.ok(src.includes("surface === 'grass' || surface === 'clay'"), 'sun venues only (hard floodlights and indoor untouched)');
  assert.ok(src.includes('root.traverse'), 'attach walks the scene');
});

test('V4 cloud shadow wiring: tier selects texture (bassa off, media 64 px, alta/ultra 128 px), main attaches the scene', () => {
  const w = weatherAt(5, 100, 'variabile');
  const texWidth = (): number => (cloudShadowUniforms.uCloudShTex.value as unknown as { image: { width: number } }).image.width;
  const view = createCloudShadows('grass', 'bassa');
  assert.equal(view.level, 0);
  view.update(w, 100, grassSun);
  assert.equal(cloudShadowUniforms.uCloudShStrength.value, 0, 'bassa: no per-pixel shadow (V3 global light)');
  assert.equal(cloudShadowActive(), false);
  assert.equal(cloudShadowUniforms.uCloudShTex.value, null, 'bassa: no texture built');

  view.setQuality('media');
  view.update(w, 100, grassSun);
  assert.equal(view.level, 1);
  assert.equal(cloudShadowActive(), true);
  assert.equal(texWidth(), 64, 'media: half-res shadow texture');
  assert.equal(cloudShadowUniforms.uCloudShStrength.value, 1);
  assert.equal(cloudShadowUniforms.uCloudShCoverage.value, w.copertura);
  const dr = cloudDrift(w, 100);
  assert.ok(Math.abs(cloudShadowUniforms.uCloudShDrift.value.x - dr.x) < 1e-12 && Math.abs(cloudShadowUniforms.uCloudShDrift.value.y - dr.z) < 1e-12);
  assert.ok(Math.abs(cloudShadowUniforms.uCloudShSun.value.x - grassSun.x) < 1e-12 && Math.abs(cloudShadowUniforms.uCloudShSun.value.y - grassSun.y) < 1e-12);

  view.setQuality('alta');
  view.update(w, 100, grassSun);
  assert.equal(view.level, 2);
  assert.equal(texWidth(), 128, 'alta: full shadow texture');
  view.setQuality('ultra');
  assert.equal(view.level, 2);
  view.update(w, 100, grassSun);
  assert.equal(cloudShadowActive(), true);

  // No sun (null direction) switches the shadow off even on a sun venue.
  view.update(w, 100, null);
  assert.equal(cloudShadowUniforms.uCloudShStrength.value, 0, 'no sun: off');
  assert.equal(cloudShadowActive(), false);

  // Hard (floodlights) and indoor never get cloud shadows (level 0, no texture built).
  cloudShadowUniforms.uCloudShTex.value = null;
  for (const s of ['hard', 'indoor'] as const) {
    const v = createCloudShadows(s, 'ultra');
    v.update(w, 100, grassSun);
    assert.equal(v.level, 0, `${s}: no cloud shadow`);
    assert.equal(cloudShadowUniforms.uCloudShStrength.value, 0);
    assert.equal(cloudShadowUniforms.uCloudShTex.value, null, `${s}: no shadow texture built`);
  }
  // Clay works like grass (sun venue).
  const clay = createCloudShadows('clay', 'alta');
  clay.update(w, 100, grassSun);
  assert.equal(clay.level, 2, 'clay: cloud shadows active');
  assert.equal(texWidth(), 128);
  cloudShadowUniforms.uCloudShStrength.value = 0; // restore the shared uniforms for other tests

  // attach(): every lit material in the scene is patched once.
  const root = new THREE.Group();
  const std = new THREE.MeshStandardMaterial();
  const phys = new THREE.MeshPhysicalMaterial();
  const basic = new THREE.MeshBasicMaterial();
  root.add(new THREE.Mesh(new THREE.BoxGeometry(), [std, basic]));
  root.add(new THREE.Mesh(new THREE.BoxGeometry(), phys));
  const att = createCloudShadows('grass', 'media');
  assert.equal(att.attach(root), 2, 'standard + physical patched, basic skipped');
  assert.equal(att.patched, 2);
  assert.equal(att.attach(root), 0, 'second attach patches nothing new');
  assert.equal(att.patched, 2);

  const mainSrc = readApp();
  assert.ok(mainSrc.includes("const initialTier = forcedQuality ?? 'media';"), 'tier picked once');
  assert.ok(mainSrc.includes('const cloudShadows = createCloudShadows(surface, initialTier);'), 'created with the weather view');
  assert.ok(mainSrc.includes('cloudShadows.attach(stage.scene);'), 'scene attached after venue and players load');
  assert.ok(mainSrc.includes('cloudShadows.setQuality(tier);'), 'quality tier updates the shadow');
  assert.ok(mainSrc.includes('cloudShadows.update(weatherNow, cloudT, weatherSun);'), 'updated every frame (match time, or preview wind clock in Gioca)');
  assert.ok(mainSrc.includes('weather: weatherState, weatherView, cloudShadows,'), 'dev probe exposes the shadow view');
  assert.ok(!mainSrc.includes('cloudShadowStrength'), 'no duplicated shadow fields in the weather state');
  assert.ok(mainSrc.indexOf('const sunTuple = skySunDir(skyFor(surface));') < mainSrc.indexOf('const weatherNow = weatherFor('), 'photo sun computed once per sky change, not every frame');
  assert.ok(mainSrc.includes('let weatherSun ='), 'sun can change with the live Gioca preview');
});

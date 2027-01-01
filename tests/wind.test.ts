import { readApp } from './sorgenti.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WIND } from '../src/config.ts';
import {
  windAt,
  windDayFromParam,
  windDirAt,
  windField,
  windGustShape,
  windMeanAt,
  windSeedFromParam,
  type WindDay,
} from '../src/sim/wind.ts';
import { WIND_GLSL_DECL, windCacheKey, windVertexGlsl } from '../src/render/windShader.ts';

const read = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('V0: wind day and seed from URL params (only the three names, unknown ignored)', () => {
  assert.equal(windDayFromParam('calmo'), 'calmo');
  assert.equal(windDayFromParam('brezza'), 'brezza');
  assert.equal(windDayFromParam('forte'), 'forte');
  assert.equal(windDayFromParam(' FORTE '), 'forte');
  assert.equal(windDayFromParam('calm'), null);
  assert.equal(windDayFromParam('ventoso'), null);
  assert.equal(windDayFromParam('tornado'), null);
  assert.equal(windDayFromParam(null), null);
  assert.equal(windDayFromParam(''), null);
  assert.equal(windSeedFromParam('123'), 123);
  assert.equal(windSeedFromParam(' 4294967296 '), 0);
  assert.equal(windSeedFromParam('-1'), 4294967295);
  assert.equal(windSeedFromParam('abc'), null);
  assert.equal(windSeedFromParam(''), null);
  assert.equal(windSeedFromParam(null), null);
});

test('V0: day presets match the roadmap table (calmo 0-1/2, brezza 2-4/6, forte 5-8/11)', () => {
  assert.deepEqual(WIND.days.calmo, { meanMin: 0, meanMax: 1, gustPeak: 2 });
  assert.deepEqual(WIND.days.brezza, { meanMin: 2, meanMax: 4, gustPeak: 6 });
  assert.deepEqual(WIND.days.forte, { meanMin: 5, meanMax: 8, gustPeak: 11 });
  const days: WindDay[] = ['calmo', 'brezza', 'forte'];
  const avg = days.map((day) => {
    let sum = 0;
    const n = 600;
    for (let i = 0; i < n; i++) {
      const w = windAt(1234, i * 0.05, 0, 0, day);
      sum += Math.hypot(w.x, w.z);
    }
    return sum / n;
  });
  assert.ok(avg[0]! < avg[1]! && avg[1]! < avg[2]!, `mean speeds must grow with the day: ${avg}`);
});

test('V0: windAt is deterministic, seed-dependent and direction follows windDirAt', () => {
  const a = windAt(42, 12.5, 3, -8, 'brezza');
  const b = windAt(42, 12.5, 3, -8, 'brezza');
  assert.deepEqual(a, b);
  const c = windAt(43, 12.5, 3, -8, 'brezza');
  assert.ok(Math.hypot(a.x - c.x, a.z - c.z) > 1e-4, 'different seed must give a different wind');
  const f = windField(42, 'forte');
  const dir = windDirAt(f, 12.5);
  assert.ok(Math.abs(Math.hypot(dir.x, dir.z) - 1) < 1e-9, 'direction is a unit vector');
  const w = windAt(42, 12.5, 3, -8, 'forte');
  const speed = Math.hypot(w.x, w.z);
  assert.ok(Math.abs(w.x - dir.x * speed) < 1e-9 && Math.abs(w.z - dir.z * speed) < 1e-9);
  assert.ok(Math.abs(dir.x * w.z - dir.z * w.x) < 1e-9, 'wind blows exactly along its direction');
});

test('V0: mean stays in the day range, speed never exceeds the gust peak', () => {
  for (const day of ['calmo', 'brezza', 'forte'] as WindDay[]) {
    const f = windField(7, day);
    const d = WIND.days[day];
    for (let i = 0; i < 400; i++) {
      const t = i * 0.37;
      const mean = windMeanAt(f, t);
      assert.ok(mean >= d.meanMin - 1e-9 && mean <= d.meanMax + 1e-9, `${day} mean ${mean}`);
      const w = windAt(7, t, (i % 13) * 2, -(i % 17) * 2, day);
      const speed = Math.hypot(w.x, w.z);
      assert.ok(speed >= -1e-9 && speed <= d.gustPeak + 1e-9, `${day} speed ${speed}`);
    }
  }
});

test('V0: direction drifts slowly within ±30° over 1-3 minutes, with seeded phases', () => {
  const f = windField(99, 'brezza');
  assert.ok(f.dirPeriod >= 90 && f.dirPeriod <= 180, `drift period ${f.dirPeriod}`);
  assert.ok(f.dirDrift <= (WIND.directionDriftDeg * Math.PI) / 180 + 1e-9);
  const base = f.dir0;
  let maxDev = 0;
  let minAngle = Infinity;
  let maxAngle = -Infinity;
  for (let i = 0; i <= 600; i++) {
    const t = i * 0.25;
    const dir = windDirAt(f, t);
    const ang = Math.atan2(dir.z, dir.x);
    let dev = ang - base;
    while (dev > Math.PI) dev -= 2 * Math.PI;
    while (dev < -Math.PI) dev += 2 * Math.PI;
    maxDev = Math.max(maxDev, Math.abs(dev));
    minAngle = Math.min(minAngle, dev);
    maxAngle = Math.max(maxAngle, dev);
  }
  assert.ok(maxDev <= (WIND.directionDriftDeg * Math.PI) / 180 + 1e-9, `drift ${maxDev}`);
  assert.ok(maxDev > 0.05, 'direction must actually drift');
  assert.ok(maxAngle - minAngle > 0.05);
  const g = windField(100, 'brezza');
  assert.notEqual(f.dirPhase, g.dirPhase);
});

test('V0: gusts travel along the wind at 9 m/s (upwind feels them first)', () => {
  const f = windField(5, 'forte');
  const dir = windDirAt(f, 10);
  const dist = 36; // 4 s of travel at 9 m/s
  const lag = dist / WIND.travelSpeed;
  const x = dir.x * dist;
  const z = dir.z * dist;
  for (const t of [3.2, 11.7, 24.9, 41.3]) {
    const here = windGustShape(f, t, x, z, dir);
    const upwindBefore = windGustShape(f, t - lag, 0, 0, dir);
    assert.ok(Math.abs(here - upwindBefore) < 1e-9, `gust front timing at t=${t}`);
  }
  // Cross-wind points feel the gust at the same time.
  const side = { x: -dir.z, z: dir.x };
  const t0 = 17.3;
  const centre = windGustShape(f, t0, 0, 0, dir);
  const beside = windGustShape(f, t0, side.x * 25, side.z * 25, dir);
  assert.ok(Math.abs(centre - beside) < 1e-9);
});

test('V0: gust shape gives real lulls and raffiche (0..1, squared formula)', () => {
  const f = windField(7, 'forte');
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < 2400; i++) {
    const s = windGustShape(f, i * 0.05, 0, 0, { x: 1, z: 0 });
    assert.ok(s >= 0 && s <= 1, `gust shape ${s}`);
    lo = Math.min(lo, s);
    hi = Math.max(hi, s);
  }
  assert.ok(lo < 0.15, `there must be lulls: min ${lo}`);
  assert.ok(hi > 0.75, `there must be strong raffiche: max ${hi}`);
  assert.equal(WIND.periods.length, 4);
  assert.ok(Math.abs(WIND.weights.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  for (let i = 0; i < WIND.periods.length; i++) {
    for (let j = i + 1; j < WIND.periods.length; j++) {
      const r = Math.max(WIND.periods[i]!, WIND.periods[j]!) / Math.min(WIND.periods[i]!, WIND.periods[j]!);
      assert.ok(Math.abs(r - Math.round(r)) > 0.05, 'gust periods must not be multiples');
    }
  }
});

test('V0: wind time is relative to startup, because epoch seconds freeze in the float32 shader uniform', () => {
  const epochSec = 1_798_642_000; // Date.now() / 1000 in 2026
  assert.equal(Math.fround(epochSec + 1 / 60), Math.fround(epochSec), 'epoch seconds cannot advance one frame in float32');
  for (const t of [1 / 60, 10, 3600, 86400]) {
    assert.ok(Math.fround(t + 1 / 60) > Math.fround(t), `relative time ${t} s must advance every frame in float32`);
  }
  const main = readApp();
  assert.ok(main.includes('let windStartWall = nowMs();'), 'startup timestamp taken once');
  assert.ok(main.includes('windStartWall = nowMs();'), 'clock reset only at kickoff / preview start');
  assert.ok(main.includes('const windT = Math.max(0, (frameWall - windStartWall) / 1000);'), 'relative, non-negative wind time');
  assert.ok(main.includes('updateWind(windSeed, windDay, windT,'), 'uniforms use the relative time');
  assert.ok(main.includes('updateWindArrow(windT)'), 'debug arrow uses the same relative time');
  assert.ok(!main.includes('updateWind(windSeed, windDay, frameWall / 1000'), 'no epoch time in the wind uniforms');
  assert.ok(!main.includes('updateWindArrow(frameWall / 1000)'), 'no epoch time in the debug arrow');
});

test('V0-V1: vegetation shader uses the shared wind uniforms, instancing and world-space bend', () => {
  const shader = windVertexGlsl(WIND.profiles.pine);
  for (const u of ['uWindDir', 'uWindSpeed', 'uGust', 'uTime', 'uGustPhases', 'uWindFlutter']) {
    assert.ok(WIND_GLSL_DECL.includes(u), `missing uniform ${u}`);
  }
  assert.ok(!WIND_GLSL_DECL.includes('uWindTravel'), 'travel speed is a config constant, not a uniform');
  assert.ok(shader.includes('USE_INSTANCING'));
  assert.ok(shader.includes('instanceMatrix[3].xyz'));
  assert.ok(shader.includes(WIND.bend.toFixed(5)), 'shared bend coefficient');
  assert.ok(shader.includes('wtt = uTime - dot(wbase.xz, uWindDir) / ' + WIND.travelSpeed + '.0'), 'baked travel speed');
  assert.ok(shader.includes('transformed.y, 0.0, 1.0'), 'height weight');
  assert.ok(shader.includes('* wm)') && shader.includes('max(wsc2'), 'bend converted back to local space');
  const leafPine = windVertexGlsl(WIND.profiles.pine);
  const woodPine = windVertexGlsl({ ...WIND.profiles.pine, flutter: 0 });
  assert.notEqual(leafPine, woodPine, 'wood parts must not flutter');
  assert.ok(windVertexGlsl(WIND.profiles.hedge).includes('0.0 * wh * wh'), 'hedge sprigs have zero trunk bend');
  assert.ok(windVertexGlsl(WIND.profiles.grass).includes('0.0 * wh * wh'), 'grass blades have zero trunk bend');
  assert.notEqual(windCacheKey(WIND.profiles.olive), windCacheKey(WIND.profiles.broadleaf));
});

test('V0-V1: every plant family hooks the wind; tree shadows use a wind depth material; HUD has the debug arrow', () => {
  for (const file of ['src/render/pines.ts', 'src/render/olives.ts', 'src/render/hedges.ts', 'src/render/mediterranean.ts', 'src/render/nature.ts']) {
    const src = read(file);
    assert.ok(src.includes('applyWind('), `${file} must call applyWind`);
  }
  const nature = read('src/render/nature.ts');
  assert.ok(nature.includes("key: n.parent?.name || m.name"), 'grass tuft lists are picked from the GLB parent nodes (tuft-a..d)');
  assert.ok(nature.includes("customProgramCacheKey = () => 'grass-tufts-wear'"), 'wear shader kept on the grass tufts');
  const pines = read('src/render/pines.ts');
  assert.ok(pines.includes('windDepthMaterial('), 'pine shadow casters must move with the wind');
  assert.ok(pines.includes('customDepthMaterial'), 'shadow depth material on the caster');
  const main = readApp();
  assert.ok(main.includes('windDayFromParam(query.get(\'vento\'))'));
  assert.ok(main.includes("windSeedFromParam(query.get('seedmeteo'))"));
  assert.ok(main.includes('updateWind(windSeed, windDay'));
  assert.ok(main.includes("surface === 'indoor'"), 'indoor hall must stay still');
  const html = read('index.html');
  assert.ok(html.includes('id="wind-arrow"') && html.includes('id="wind-arrow-icon"'));
  const css = read('src/style.css');
  assert.ok(css.includes('#wind-arrow.hidden'));
});

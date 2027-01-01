import { readApp } from './sorgenti.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { WIND, WIND_PROPS } from '../src/config.ts';
import { dustPuffRate, flagPose, netShiver, tarpBillow, umbrellaVibe } from '../src/sim/windProps.ts';
import { windAudioLevel } from '../src/audio/mix.ts';
import { AUDIO_SPRITE } from '../src/audio/sprite.ts';
import { WIND_GLSL_DECL, windSpeedGlsl } from '../src/render/windShader.ts';
import {
  applyPropWind,
  flagWindGlsl,
  netWindGlsl,
  palmWindGlsl,
  tarpWindGlsl,
  umbrellaWindGlsl,
} from '../src/render/windProps.ts';
import { windUniforms } from '../src/render/windUniforms.ts';

const read = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const SURFACES = ['hard', 'clay', 'grass', 'indoor'] as const;

test('V5 flags: point downwind, wave with the speed and hang down along the pole when calm', () => {
  const P = WIND_PROPS.flag;
  assert.ok(P.waveMax > 0.1 && P.waveMax <= 0.35, 'wave amplitude at the loose edge in 10-35 cm');
  const still = flagPose(0);
  assert.equal(still.droop, 1, 'no wind: flag hangs down');
  assert.equal(still.wave, 0, 'no wind: no wave');
  assert.equal(flagPose(0.4).droop, 1, 'calm day: still hanging');
  assert.equal(flagPose(4).droop, 0, 'breeze/strong: flag flies');
  assert.ok(flagPose(3).droop > 0 && flagPose(3).droop < 1, 'in between');
  assert.ok(Math.abs(flagPose(9).wave - P.waveMax) < 1e-12, 'full wind: full wave');
  assert.ok(flagPose(3).wave > 0 && flagPose(3).wave < P.waveMax, 'wave grows with the speed');
  assert.ok(flagPose(9).omega > flagPose(3).omega && flagPose(3).omega > still.omega, 'frequency grows with the speed');
  assert.deepEqual(flagPose(5), flagPose(5), 'deterministic');
  let prevWave = -1;
  let prevDroop = 2;
  for (let s = 0; s <= 12; s += 0.25) {
    const p = flagPose(s);
    assert.ok(p.wave >= prevWave - 1e-12, `wave not decreasing at ${s}`);
    assert.ok(p.droop <= prevDroop + 1e-12, `droop not decreasing at ${s}`);
    assert.ok(p.droop >= 0 && p.droop <= 1 && p.wave >= 0 && p.wave <= P.waveMax + 1e-12);
    prevWave = p.wave;
    prevDroop = p.droop;
  }

  const glsl = flagWindGlsl(1.7, 1.05);
  for (const t of ['#ifdef USE_INSTANCING', 'instanceMatrix[3].xz', 'windSpeedAt(', `smoothstep(${P.calmFull.toFixed(1)}, ${P.droopAt.toFixed(1)}, fspd)`,
    'pow(fu, 1.25)', `${P.waveMax} * pow`, 'float fom = 6.2831853 * (', 'uTime', '(1.0 - fdrop)', 'uWindDir.x * px - uWindDir.y * fz', 'transformed = vec3']) {
    assert.ok(glsl.includes(t), `flag GLSL contains ${t}`);
  }
  const flags = read('src/render/flags.ts');
  for (const t of ['applyPropWind(', 'flagWindGlsl(', 'InstancedMesh', 'new THREE.Matrix4()', 'makeTranslation']) {
    assert.ok(flags.includes(t), `flags.ts uses ${t}`);
  }
  assert.ok(!flags.includes('Math.sin(u * 5 + phase) * 0.13'), 'old baked static wave removed');
});

test('V5 tarps, umbrellas and net: small wind motion inside the spec limits, shared wind uniforms', () => {
  assert.ok(WIND_PROPS.tarp.billowMin >= 0.01 && WIND_PROPS.tarp.billowMax <= 0.04, 'tarpaulin billow 1-4 cm');
  assert.equal(tarpBillow(0), WIND_PROPS.tarp.billowMin);
  assert.ok(Math.abs(tarpBillow(WIND_PROPS.tarp.fullSpeed) - WIND_PROPS.tarp.billowMax) < 1e-12);
  assert.equal(umbrellaVibe(0), 0);
  assert.ok(umbrellaVibe(20) === WIND_PROPS.umbrella.vibeMax && WIND_PROPS.umbrella.vibeMax <= 0.03, 'umbrella rim vibration small');
  assert.equal(netShiver(0), 0);
  assert.ok(WIND_PROPS.net.shiverMax <= 0.003 && WIND_PROPS.net.shiverMax >= 0.002, 'net shiver 2-3 mm');
  assert.ok(Math.abs(netShiver(20) - WIND_PROPS.net.shiverMax) < 1e-12);
  let prevT = 0;
  let prevU = 0;
  let prevN = 0;
  for (let s = 0; s <= 12; s += 0.25) {
    assert.ok(tarpBillow(s) >= prevT && umbrellaVibe(s) >= prevU && netShiver(s) >= prevN, `monotonic at ${s}`);
    prevT = tarpBillow(s);
    prevU = umbrellaVibe(s);
    prevN = netShiver(s);
  }

  const tarp = tarpWindGlsl();
  for (const t of ['windSpeedAt(', 'aTarp.x', 'aTarp.y', 'objectNormal', 'uTime', `${WIND_PROPS.tarp.billowMin} +`, '0.03 * tu']) {
    assert.ok(tarp.includes(t), `tarp GLSL contains ${t}`);
  }
  const umb = umbrellaWindGlsl();
  for (const t of ['#ifdef USE_INSTANCING', 'instanceMatrix', 'windSpeedAt(', 'smoothstep(0.3, 0.95, length(position.xz))', 'uWindDir', 'uTime', '.025 * clamp' ]) {
    assert.ok(umb.includes(t), `umbrella GLSL contains ${t}`);
  }
  assert.ok(umb.includes('length(position.xz)'), 'umbrella weight by radius: pole (small radius) fixed');
  const net = netWindGlsl();
  for (const t of ['windSpeedAt(', 'smoothstep(0.0, 0.95, position.y)', 'transformed.x +=', 'sin(uTime * 6.5 + position.z * 2.7 + position.y * 4.0)', '.0025 * clamp']) {
    assert.ok(net.includes(t), `net GLSL contains ${t}`);
  }

  // Shared helper: keeps existing hooks, adds the shared wind uniforms and the speed function, combines the cache key.
  const mat = new THREE.MeshStandardMaterial();
  let oldCalls = 0;
  (mat as unknown as { onBeforeCompile: (s: FakeShader, r: unknown) => void }).onBeforeCompile = (shader) => {
    oldCalls++;
    shader.vertexShader += '\n// old-hook';
  };
  const beforeKey = mat.customProgramCacheKey();
  applyPropWind(mat, 'tarp', tarp, 'attribute vec2 aTarp;');
  const shader: FakeShader = { uniforms: {}, vertexShader: '#include <common>\nvoid main(){\n#include <begin_vertex>\n}', fragmentShader: '' };
  (mat.onBeforeCompile as unknown as (s: FakeShader, r: unknown) => void)(shader, null);
  assert.equal(oldCalls, 1, 'existing hook still runs');
  assert.ok(shader.vertexShader.includes('// old-hook'));
  assert.ok(shader.uniforms.uWindDir === windUniforms.uWindDir && shader.uniforms.uGust === windUniforms.uGust && shader.uniforms.uTime === windUniforms.uTime);
  for (const t of ['uWindDir', 'uWindSpeed', 'uGust', 'uTime', 'uGustPhases', 'uWindFlutter']) assert.ok(shader.vertexShader.includes(t), `uniform ${t}`);
  assert.ok(shader.vertexShader.includes('float windSpeedAt(vec2 wp)'), 'shared speed function injected');
  assert.ok(shader.vertexShader.includes('attribute vec2 aTarp;'));
  assert.ok(shader.vertexShader.indexOf('attribute vec2 aTarp;') < shader.vertexShader.indexOf('void main'));
  assert.ok(shader.vertexShader.includes('transformed += objectNormal * (aTarp.y * tbillow * (0.55 + 0.45 * sin(tph)))'));
  assert.ok(mat.customProgramCacheKey().includes(beforeKey) && mat.customProgramCacheKey().includes('|windprop-tarp'));

  // Speed function mirrors the shared wind field (same constants as wind.ts / windShader.ts).
  const speed = windSpeedGlsl();
  for (const t of ['float windSpeedAt(vec2 wp)', 'uTime - dot(wp, uWindDir)', `${WIND.travelSpeed}.0`, `${WIND.gustShapeBias} +`, `${WIND.gustShapeGain} * wraw`, 'uWindSpeed + uGust * wshape']) {
    assert.ok(speed.includes(t), `windSpeedAt contains ${t}`);
  }
  assert.ok(WIND_GLSL_DECL.includes('uWindSpeed') && WIND_GLSL_DECL.includes('uGustPhases'));

  const tarps = read('src/render/tarps.ts');
  assert.ok(tarps.includes("setAttribute('aTarp'") && tarps.includes('applyPropWind(cloth, \'tarp\'') && tarps.includes('attribute vec2 aTarp;'));
  assert.ok(tarps.includes('tie * Math.sin(Math.PI * v)'), 'billow weight zero at posts, bottom and rail');
  const netMesh = read('src/render/netMesh.ts');
  assert.ok(netMesh.includes('for (const m of [cordMat, tape.material, strapMat]) applyPropWind(m, \'net\', netWind)'));
  assert.ok(!netMesh.includes('veilMat]) applyPropWind'), 'far veil left unpatched (a 2.5 mm shiver is invisible at 8+ m)');
});

test('V5 palm and indoor: fronds bend by height, pot and hall stay still, monstera has no wind', () => {
  const P = WIND_PROPS.palm;
  assert.equal(P.height, 1.72, 'palm height: one value for HEIGHT.palm and the GLSL normalisation');
  assert.ok(P.bend > 0 && P.bend < P.branch, 'stem barely, fronds stronger');
  assert.ok(P.flutter > 0.2, 'frond tips flutter');
  const glsl = palmWindGlsl();
  for (const t of ['#ifdef USE_INSTANCING', 'position.y / 1.72', 'ph * ph', WIND.bend.toFixed(5), `${P.bend} * ph`, `${P.branch} * ph`, 'uWindFlutter', 'max(psc2', 'transformed += ((']) {
    assert.ok(glsl.includes(t), `palm GLSL contains ${t}`);
  }
  assert.ok(glsl.includes('* pspd * pspd'), 'bend scales with the squared speed: zero when the wind is zero');
  const cs = read('src/render/courtside.ts');
  assert.ok(cs.includes("if (name === 'umbrella') applyPropWind(part.mat, 'umbrella', umbrellaWindGlsl());"));
  assert.ok(cs.includes('palm: WIND_PROPS.palm.height,'));
  assert.ok(cs.includes("else if (name === 'palm' && !/pot/i.test(part.mat.name)) applyPropWind(part.mat, 'palm', palmWindGlsl());"));
  assert.ok(!/monstera[^\n]*applyPropWind/.test(cs), 'monstera is never hooked to the wind');
  assert.ok(!/judge[^\n]*applyPropWind/.test(cs) && !/bench[^\n]*applyPropWind/.test(cs));
  // Indoor: shared uniforms have speed 0 and gust 0 (updateWind), so every prop formula gives no movement.
  const main = readApp();
  assert.ok(main.includes("updateWind(windSeed, windDay, windT, surface === 'indoor', quality.current !== 'bassa');"), 'indoor wind stays zero');
});

test('V5 clay dust and wind audio follow the same wind field (rare red puffs, loop tied to the gusts)', () => {
  const D = WIND_PROPS.dust;
  assert.equal(dustPuffRate(0), 0);
  assert.equal(dustPuffRate(D.minSpeed), 0, 'no wind puff below the threshold');
  assert.ok(D.maxRate > 0 && D.maxRate <= 0.1, 'rare: at most one puff every 10 s');
  assert.ok(Math.abs(dustPuffRate(D.fullSpeed) - D.maxRate) < 1e-12, 'full wind: max rate');
  let prev = 0;
  for (let s = 0; s <= 12; s += 0.25) {
    const v = dustPuffRate(s);
    assert.ok(v >= prev && v >= 0 && v <= D.maxRate, `dust rate monotonic and bounded at ${s}`);
    prev = v;
  }

  for (const speed of [0, 0.5, 2, 5, 9, 15]) assert.equal(windAudioLevel('indoor', speed), 0, 'hall is silent');
  assert.equal(windAudioLevel('hard', 0), 0);
  assert.ok(windAudioLevel('hard', 0.1) < 0.005, 'calm: almost silent');
  let pm = 0;
  for (let s = 0; s <= 14; s += 0.5) {
    const v = windAudioLevel('hard', s);
    assert.ok(v >= pm - 1e-12 && v <= WIND_PROPS.audioWind.max + 1e-12, `audio level monotonic and bounded at ${s}`);
    pm = v;
  }
  const top = windAudioLevel('hard', 12);
  assert.ok(Math.abs(top - WIND_PROPS.audioWind.max) < 1e-12 && top <= 0.35, 'strong wind loop level');
  assert.ok(windAudioLevel('hard', 6) > windAudioLevel('hard', 2), 'louder with stronger wind');
  for (const s of SURFACES.slice(0, 3)) assert.equal(windAudioLevel(s, 6), windAudioLevel('hard', 6), `${s}: same wind field`);

  const sprite = AUDIO_SPRITE.wind_loop;
  assert.ok(sprite, 'wind_loop in the audio sprite');
  assert.ok(sprite[1] >= 4000 && sprite[1] <= 9000, `wind_loop length ${sprite[1]} ms (a long loop)`);
  assert.equal(Object.keys(AUDIO_SPRITE).length, 38);
  const venues = read('tools/audio-venues.mjs');
  assert.ok(venues.includes('const windLoop') && venues.includes('wind_loop: windLoop(') && venues.includes('bandpass(noise(total, r), 3300'), 'leaf hiss synthesized in the venue loops');
  assert.ok(read('tools/make-audio.mjs').includes("'wind_loop'"), 'sprite generator includes wind_loop');
  assert.ok(read('assets/CREDITS.md').includes('wind_loop'), 'credits list the wind loop (own CC0 synthesis)');

  const mix = read('src/audio/mix.ts');
  assert.ok(mix.includes('export function windAudioLevel') && mix.includes("if (surface === 'indoor') return 0"));
  const audio = read('src/audio/game-audio.ts');
  for (const t of ["howl.play('wind_loop')", 'howl.loop(true, id)', 'windAudioLevel(a.surface, a.wind ?? 0)', 'howl.volume(windVol, windId)', 'wind: windVol']) {
    assert.ok(audio.includes(t), `game-audio uses ${t}`);
  }

  const fx = read('src/render/effects.ts');
  for (const t of ['dustPuffRate(', 'footDust.gust(rnd(-11, 11), rnd(-5.5, 5.5), wx, wz)', 'footDust.update(dt, camera, wind)', 'p.vx += (wx - p.vx) * 0.3', 'update(a: EffectsInput, wind?: { x: number; z: number })']) {
    assert.ok(fx.includes(t), `effects.ts uses ${t}`);
  }
  assert.ok(!fx.includes('windK'), 'no per-particle wind coefficient: one coupling for all dust');
  const fd = read('src/render/footDust.ts');
  assert.ok(fd.includes('gust, update') && fd.includes('wind?: { x: number; z: number }') && fd.includes('p.vx += (wx - p.vx) * 0.55'));
  const main = readApp();
  assert.ok(main.includes('const windNow = surface === \'indoor\' ? { x: 0, z: 0 } : windAt(windSeed, windT, 0, 0, windDay);'), 'one wind vector from windAt');
  assert.equal((main.match(/camera: stage\.camera \}, windNow\);/g) ?? []).length, 2, 'both live and replay dust updates get the wind');
  assert.ok(main.includes('wind: Math.hypot(windNow.x, windNow.z) });'), 'audio tick follows the same wind vector');
});

type FakeShader = { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string };

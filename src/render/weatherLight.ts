// V3 (CONTINUAZIONE.md, Parte B §5.3): light changes when a cloud covers the sun (copertoSole 0..1).
// Only the two sun venues (grass, clay) change: key light 100% -> 30% (spec 25-40%), warmer -> neutral/cool,
// environmentIntensity 100% -> 115% (spec 110-120%; the HDRI environment map is NEVER regenerated),
// exposure +7% (spec +5-8%), shadow radius 2 -> 5 (sharper -> softer), fog azure -> grey-blue.
// Evening hard arena keeps its floodlights unchanged; indoor is untouched.
// V4 (§5.4): when the cloud shadow is active on the materials (cloudShadow = true), the key light no longer dims
// globally (keyMul = 1): the per-pixel cloud shadow already removes the direct light, so no double darkening.
import * as THREE from 'three';
import { WEATHER } from '../config.ts';
import { cloudShadowActive } from './cloudShadow.ts';
import type { Stage } from './scene.ts';
import type { SkySpec } from './sky.ts';
import type { SurfaceName } from '../sim/ball.ts';

export type WeatherLightMix = {
  active: boolean;
  cover: number; // clamped sun cover 0..1
  keyMul: number; // multiplier on SkySpec.key.intensity
  envMul: number; // multiplier on SkySpec.environment
  exposureMul: number; // multiplier on SkySpec.exposure
  shadowRadius: number; // PCF kernel radius in texels
  backgroundMul: number; // multiplier on SkySpec.background
  keyColor: THREE.Color;
  fogColor: THREE.Color;
};

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** Pure light mix for a sun cover value; active only for sun venues (grass, clay). `cloudShadow`: per-pixel shading. */
export function weatherLightMix(spec: SkySpec, surface: SurfaceName, cover: number, cloudShadow = false): WeatherLightMix {
  const c = clamp01(cover);
  const baseKey = new THREE.Color(spec.key.color);
  const baseFog = new THREE.Color(spec.fog);
  if (spec.key.source !== 'sun' || surface === 'indoor' || surface === 'hard') {
    return {
      active: false, cover: 0, keyMul: 1, envMul: 1, exposureMul: 1,
      shadowRadius: WEATHER.light.shadowBase, backgroundMul: 1, keyColor: baseKey, fogColor: baseFog,
    };
  }
  const L = WEATHER.light;
  const fogHex = surface === 'clay' ? L.fogCovered.clay : L.fogCovered.grass;
  return {
    active: true,
    cover: c,
    keyMul: cloudShadow ? 1 : lerp(1, L.keyMin, c), // V4: no global dim when the cloud shadow shades the materials
    envMul: lerp(1, L.envMax, c),
    exposureMul: lerp(1, L.exposureMax, c),
    shadowRadius: lerp(L.shadowBase, L.shadowMax, c),
    backgroundMul: lerp(1, L.bgCovered, c),
    keyColor: baseKey.lerp(new THREE.Color(L.keyCool), c),
    fogColor: baseFog.lerp(new THREE.Color(fogHex), c),
  };
}

/** Apply the weather light mix to the stage; returns the numbers used (for dev probes). */
export function applyWeatherLight(stage: Stage, spec: SkySpec, surface: SurfaceName, cover: number): WeatherLightMix {
  const m = weatherLightMix(spec, surface, cover, cloudShadowActive());
  if (!m.active) return m;
  const { key, renderer, scene } = stage;
  key.intensity = spec.key.intensity * m.keyMul;
  key.color.copy(m.keyColor);
  key.shadow.radius = m.shadowRadius;
  renderer.toneMappingExposure = spec.exposure * m.exposureMul;
  scene.environmentIntensity = spec.environment * m.envMul;
  scene.backgroundIntensity = spec.background * m.backgroundMul;
  if (scene.fog instanceof THREE.Fog) scene.fog.color.copy(m.fogColor);
  return m;
}

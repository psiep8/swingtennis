// V0 (CONTINUAZIONE.md, Parte B §2.2): one shared set of wind uniforms for every material. main.ts updates it once
// per frame; the vegetation materials read the same objects (no per-vertex CPU work, no per-material copies).
import * as THREE from 'three';
import { WIND } from '../config.ts';
import { windDirAt, windField, windMeanAt, type WindDay } from '../sim/wind.ts';

export const windUniforms = {
  uWindDir: { value: new THREE.Vector2(1, 0) }, // unit direction on the ground (x, z)
  uWindSpeed: { value: 0 }, // slow mean wind speed (m/s)
  uGust: { value: 0 }, // extra speed added at the peak of a gust (m/s)
  uTime: { value: 0 }, // seconds
  uGustPhases: { value: new THREE.Vector4() }, // the seed's four gust phases
  uWindTravel: { value: WIND.travelSpeed as number }, // gust front speed (m/s)
  uWindFlutter: { value: 1 }, // leaf flutter on/off (0 on the low quality tier)
};

/**
 * Update the shared wind uniforms for this frame. `indoor` kills the wind (the hall stays still); `flutter` turns the
 * quick leaf tremor off on the low tier (trunk and branches still bend).
 */
export function updateWind(seed: number, day: WindDay, time: number, indoor: boolean, flutter: boolean): void {
  const f = windField(seed, day);
  const dir = windDirAt(f, time);
  const mean = windMeanAt(f, time);
  const on = indoor ? 0 : 1;
  windUniforms.uWindDir.value.set(dir.x, dir.z);
  windUniforms.uWindSpeed.value = mean * on;
  windUniforms.uGust.value = (f.gustPeak - mean) * on;
  windUniforms.uTime.value = time;
  windUniforms.uGustPhases.value.set(f.phases[0], f.phases[1], f.phases[2], f.phases[3]);
  windUniforms.uWindTravel.value = f.travelSpeed;
  windUniforms.uWindFlutter.value = flutter ? 1 : 0;
}

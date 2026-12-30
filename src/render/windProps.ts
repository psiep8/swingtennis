// V5 (CONTINUAZIONE.md, Parte B §6): wind shader code for flags, tarpaulins, umbrellas, palms and the net.
// One shared patch helper (same pattern as applyWind) plus the GLSL chunks; formulas mirror src/sim/windProps.ts
// and read the shared wind uniforms (windUniforms.ts). Indoor: uWindSpeed = uGust = 0, so everything stays still.
import * as THREE from 'three';
import { WIND, WIND_PROPS } from '../config.ts';
import { windUniforms } from './windUniforms.ts';
import { WIND_GLSL_DECL, windSpeedGlsl } from './windShader.ts';

const f = (n: number): string => (Number.isInteger(n) ? n.toFixed(1) : String(n));

/**
 * Patch a material so its vertices follow the wind through `chunk` (added after `#include <begin_vertex>`).
 * `decl` is added at the top (extra attributes); existing onBeforeCompile hooks are kept and the cache key combined.
 */
export function applyPropWind(mat: THREE.Material, key: string, chunk: string, decl = ''): void {
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey();
  mat.onBeforeCompile = (shader, renderer) => {
    Object.assign(shader.uniforms, windUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${WIND_GLSL_DECL}\n${windSpeedGlsl()}${decl ? `\n${decl}` : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${chunk}`);
    if (prev) prev.call(mat, shader, renderer);
  };
  mat.customProgramCacheKey = () => `${prevKey}|windprop-${key}`;
  mat.needsUpdate = true;
}

/**
 * Flag (instanced; local origin on the pole top, x 0..fw along the cloth, y -fh..0 downward). Calm: the loose edge
 * falls beside the pole (droop); wind: the flag points downwind and waves with amplitude and frequency from the speed.
 */
export function flagWindGlsl(fw: number, fh: number): string {
  const P = WIND_PROPS.flag;
  return `#ifdef USE_INSTANCING
{
  vec2 fbase = instanceMatrix[3].xz;
  float fspd = windSpeedAt(fbase);
  float fdrop = 1.0 - smoothstep(${f(P.calmFull)}, ${f(P.droopAt)}, fspd);
  float fu = clamp((fspd - ${f(P.waveMinSpeed)}) / ${f(P.fullSpeed - P.waveMinSpeed)}, 0.0, 1.0);
  float fwave = ${f(P.waveMax)} * pow(fu, 1.25);
  float fom = 6.2831853 * (${f(P.freqCalm)} + ${f(P.freqFull - P.freqCalm)} * fu);
  float fk = position.x / ${f(fw)};
  float px = position.x * (1.0 - 0.72 * fdrop);
  float py = position.y - fdrop * ${f(fh)} * 0.95 * fk;
  float fph = fbase.x * 0.61 + fbase.y * 0.37;
  float wav = sin(1.9 * position.x - fom * uTime + fph) * 0.7
    + sin(2.7 * position.x - fom * 1.37 * uTime + fph * 1.7) * 0.3;
  float fz = (1.0 - fdrop) * fwave * fk * (0.25 + 0.75 * fk) * wav;
  py += (1.0 - fdrop) * fwave * 0.35 * fk * fk * sin(1.3 * position.x - fom * 0.8 * uTime + fph + 1.1);
  vec2 fdir = normalize(uWindDir + vec2(1e-5, 0.0));
  transformed = vec3(fdir.x * px - fdir.y * fz, py, fdir.y * px + fdir.x * fz);
}
#endif`;
}

/** Tarpaulin cloth: billow 1-4 cm travelling along the cloth (aTarp = (metres along, fixed weight 0 at posts/rail)). */
export function tarpWindGlsl(): string {
  const P = WIND_PROPS.tarp;
  return `{
  float tspd = windSpeedAt(position.xz);
  float tu = clamp(tspd / ${f(P.fullSpeed)}, 0.0, 1.0);
  float tbillow = ${f(P.billowMin)} + ${f(P.billowMax - P.billowMin)} * tu;
  float twav = 0.55 + 0.45 * sin(6.2831853 * (aTarp.x / ${f(P.waveLen)} - uTime * (0.45 + 0.55 * tu) * ${f(P.travel)} / ${f(P.waveLen)})
    + position.x * 0.07 + position.z * 0.11);
  transformed += objectNormal * (aTarp.y * tbillow * twav);
}`;
}

/** Umbrella (instanced): rim and fringes vibrate with the gusts; the pole (small radius) stays still. */
export function umbrellaWindGlsl(): string {
  const P = WIND_PROPS.umbrella;
  return `#ifdef USE_INSTANCING
{
  mat3 um = mat3(instanceMatrix);
  vec3 ubase = instanceMatrix[3].xyz;
  float uspd = windSpeedAt(ubase.xz);
  float uvibe = ${f(P.vibeMax)} * clamp(uspd / ${f(P.fullSpeed)}, 0.0, 1.0);
  float uw = smoothstep(0.3, 0.95, length(position.xz));
  float uph = ubase.x * 0.7 + ubase.z * 0.4;
  float ua = sin(uTime * 9.0 + dot(position.xz, vec2(31.0, 17.0)) + uph) * 0.65
    + sin(uTime * 15.0 + position.x * 43.0 + position.z * 29.0 + uph * 1.7) * 0.35;
  vec3 udisp = vec3(uWindDir.x, -0.35, uWindDir.y) * (uvibe * uw * (0.45 + 0.55 * ua));
  vec3 usc2 = vec3(dot(um[0], um[0]), dot(um[1], um[1]), dot(um[2], um[2]));
  transformed += (udisp * um) / max(usc2, vec3(1e-6));
}
#endif`;
}

/** Potted palm (instanced, foliage material only): stem barely, fronds strongly, tip most; weight = (y / height)^2. */
export function palmWindGlsl(height: number): string {
  const P = WIND.profiles.palm;
  return `#ifdef USE_INSTANCING
{
  mat3 pm = mat3(instanceMatrix);
  vec3 pbase = instanceMatrix[3].xyz;
  float pspd = windSpeedAt(pbase.xz);
  float pamp = ${WIND.bend.toFixed(5)} * pspd * pspd;
  float ph = clamp(position.y / ${f(height)}, 0.0, 1.0);
  float pphase = dot(pbase.xz, vec2(0.37, 0.61));
  vec3 pdir = vec3(uWindDir.x, 0.0, uWindDir.y);
  vec3 pside = vec3(-uWindDir.y, 0.0, uWindDir.x);
  vec3 pbend = pdir * pamp * ${f(P.bend)} * ph * ph * (0.7 + 0.3 * sin(uTime * 2.6 + pphase));
  vec3 pbranch = pside * pamp * ${f(P.branch)} * ph * ph
    * (0.55 * sin(uTime * 8.0 + pphase + ph * 6.0) + 0.45 * sin(uTime * 5.2 + pphase * 1.7));
  vec3 pflut = vec3(
    sin(uTime * 23.0 + dot(position, vec3(31.0, 17.0, 23.0))),
    0.6 * sin(uTime * 19.0 + dot(position, vec3(19.0, 11.0, 29.0))),
    cos(uTime * 21.0 + dot(position, vec3(13.0, 29.0, 17.0)))
  ) * pamp * ${f(P.flutter)} * uWindFlutter * ph;
  vec3 psc2 = vec3(dot(pm[0], pm[0]), dot(pm[1], pm[1]), dot(pm[2], pm[2]));
  transformed += ((pbend + pbranch + pflut) * pm) / max(psc2, vec3(1e-6));
}
#endif`;
}

/** Net shiver: at most 2.5 mm, graphic only; the top tape moves most, the bottom cord barely. */
export function netWindGlsl(): string {
  const P = WIND_PROPS.net;
  return `{
  float nspd = windSpeedAt(position.xz);
  float nsh = ${f(P.shiverMax)} * clamp(nspd / ${f(P.fullSpeed)}, 0.0, 1.0);
  float nw = smoothstep(0.0, 0.95, position.y);
  float np = uTime * 6.5 + position.z * 2.7 + position.y * 4.0;
  transformed.x += nsh * nw * (0.7 * sin(np) + 0.3 * sin(np * 1.7 + 1.3));
  transformed.z += nsh * 0.5 * nw * sin(np * 0.8 + 0.7);
}`;
}

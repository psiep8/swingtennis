// V1 (CONTINUAZIONE.md, Parte B §3): pure GLSL for the vegetation wind. No three.js here, so tests can read it.
// The gust formula is the same as src/sim/wind.ts (bias + gain × weighted sines, squared); the front travels along
// the wind at WIND.travelSpeed, so the gust arrives first upwind. Displacement is in world metres, converted to the
// instance's local space (main bend + branches + leaf flutter; base h = 0 never moves).
import { WIND } from '../config.ts';

export type WindProfile = Readonly<{ bend: number; branch: number; flutter: number }>;

export const WIND_GLSL_DECL = [
  'uniform vec2 uWindDir;',
  'uniform float uWindSpeed;',
  'uniform float uGust;',
  'uniform float uTime;',
  'uniform vec4 uGustPhases;',
  'uniform float uWindFlutter;',
].join('\n');

const f = (n: number): string => (Number.isInteger(n) ? n.toFixed(1) : String(n));

/** Vertex code added after `#include <begin_vertex>`: only instanced meshes (all the vegetation). */
export function windVertexGlsl(p: WindProfile): string {
  const w = WIND.weights;
  const per = WIND.periods;
  const phases = ['uGustPhases.x', 'uGustPhases.y', 'uGustPhases.z', 'uGustPhases.w'];
  const gust = per.map((sec, i) => `${f(w[i]!)} * sin(6.2831853 * wtt / ${f(sec)} + ${phases[i]})`).join(' + ');
  return `#ifdef USE_INSTANCING
{
  mat3 wm = mat3(instanceMatrix);
  vec3 wbase = instanceMatrix[3].xyz;
  float wphase = dot(wbase.xz, vec2(0.37, 0.61));
  float wh = clamp(transformed.y, 0.0, 1.0);
  float wr = length(transformed.xz);
  float wtt = uTime - dot(wbase.xz, uWindDir) / ${f(WIND.travelSpeed)};
  float wraw = ${gust};
  float wshape = clamp(${f(WIND.gustShapeBias)} + ${f(WIND.gustShapeGain)} * wraw, 0.0, 1.0);
  wshape *= wshape;
  float wspeed = uWindSpeed + uGust * wshape;
  float wamp = ${WIND.bend.toFixed(5)} * wspeed * wspeed;
  vec3 wdir = vec3(uWindDir.x, 0.0, uWindDir.y);
  vec3 wside = vec3(-uWindDir.y, 0.0, uWindDir.x);
  vec3 wbend = wdir * wamp * ${f(p.bend)} * wh * wh * (0.7 + 0.3 * sin(uTime * 2.6 + wphase));
  vec3 wbranch = wside * wamp * ${f(p.branch)} * wr * wh
    * (0.55 * sin(uTime * 8.0 + wphase + wr * 9.0) + 0.45 * sin(uTime * 5.2 + wphase * 1.7));
  vec3 wflut = vec3(
    sin(uTime * 27.0 + dot(transformed, vec3(31.0, 17.0, 23.0))),
    0.6 * sin(uTime * 23.0 + dot(transformed, vec3(19.0, 11.0, 29.0))),
    cos(uTime * 25.0 + dot(transformed, vec3(13.0, 29.0, 17.0)))
  ) * wamp * ${f(p.flutter)} * uWindFlutter * wh;
  vec3 wsc2 = vec3(dot(wm[0], wm[0]), dot(wm[1], wm[1]), dot(wm[2], wm[2]));
  transformed += ((wbend + wbranch + wflut) * wm) / max(wsc2, vec3(1e-6));
}
#endif
`;
}

/** Cache key of one profile (so each profile compiles its own shader once). */
export function windCacheKey(p: WindProfile): string {
  return `${p.bend}_${p.branch}_${p.flutter}`;
}

/**
 * GLSL function `float windSpeedAt(vec2 wp)`: local wind speed in m/s (mean + travelling gust) at a ground point.
 * Same formula as windAt in src/sim/wind.ts; used by flags, tarpaulins, umbrellas, palms and the net (V5).
 */
export function windSpeedGlsl(): string {
  const w = WIND.weights;
  const per = WIND.periods;
  const phases = ['uGustPhases.x', 'uGustPhases.y', 'uGustPhases.z', 'uGustPhases.w'];
  const gust = per.map((sec, i) => `${f(w[i]!)} * sin(6.2831853 * wtt / ${f(sec)} + ${phases[i]})`).join(' + ');
  return `float windSpeedAt(vec2 wp) {
  float wtt = uTime - dot(wp, uWindDir) / ${f(WIND.travelSpeed)};
  float wraw = ${gust};
  float wshape = clamp(${f(WIND.gustShapeBias)} + ${f(WIND.gustShapeGain)} * wraw, 0.0, 1.0);
  wshape *= wshape;
  return uWindSpeed + uGust * wshape;
}`;
}

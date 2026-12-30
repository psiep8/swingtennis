// V2 (CONTINUAZIONE.md, Parte B §4, fase A): pure GLSL for the cloth vertex deformation. No three.js here, so tests
// can read it. Injected after `#include <skinning_vertex>`: the skinned surface is pushed by the zone spring
// (metres, uniform uClothSpring[6]) plus a small ripple along the fabric; the normal component only goes outward,
// and metres are converted to the mesh local units with modelMatrix (quantised/scaled GLBs).
import { CLOTH } from '../config.ts';

export const CLOTH_CACHE_KEY = 'cloth-a';
export const CLOTH_GLSL_DECL = [
  `uniform vec3 uClothSpring[${CLOTH.zones.length}];`,
  'uniform float uClothTime;',
  'uniform float uClothWave;',
  'attribute float aCloth;',
  'attribute float aClothZone;',
  'attribute vec3 aClothPos;',
].join('\n');

const f = (n: number): string => (Number.isInteger(n) ? n.toFixed(1) : String(n));

export function clothVertexGlsl(): string {
  const last = CLOTH.zones.length - 1;
  const rate = CLOTH.waveTimeRate;
  return `if (aCloth > 0.001) {
  int cz = int(clamp(aClothZone + 0.5, 0.0, ${last}.0));
  vec3 cspring = uClothSpring[cz];
  float cw1 = sin(dot(aClothPos, vec3(17.0, 19.0, 13.0)) - uClothTime * ${f(rate)});
  float cw2 = sin(dot(aClothPos, vec3(-9.0, 23.0, 15.0)) - uClothTime * ${(rate * 0.68).toFixed(2)});
  vec3 cn = objectNormal / max(length(objectNormal), 1e-6);
  vec3 ct1 = cross(cn, vec3(0.0, 1.0, 0.0));
  ct1 = length(ct1) > 1e-4 ? normalize(ct1) : vec3(1.0, 0.0, 0.0);
  vec3 ct2 = cross(cn, ct1);
  vec3 cd = (cspring * (1.0 + 0.18 * cw1) + (ct1 * cw1 + ct2 * cw2 * 0.5) * uClothWave) * aCloth;
  float cin = dot(cd, cn);
  if (cin < 0.0) cd -= cn * cin;
  transformed += cd / max(length(modelMatrix[0].xyz), 1e-12);
}
`;
}

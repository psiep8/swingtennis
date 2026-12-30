// V1 (CONTINUAZIONE.md, Parte B §3.2): reusable applyWind(material, profile) for instanced vegetation, plus the
// matching depth material for moving tree shadows (same vertex modification, leaf alpha kept).
import * as THREE from 'three';
import { windUniforms } from './windUniforms.ts';
import { WIND_GLSL_DECL, windCacheKey, windVertexGlsl, type WindProfile } from './windShader.ts';

/**
 * Patch a material so its instanced vertices bend with the shared wind. Existing onBeforeCompile hooks (grass wear)
 * are kept: the wind is added after `begin_vertex` and then the old hook runs; its own replace of the same include
 * puts the wear scaling before the wind. The old cache key is saved before replacing the hook, then combined.
 */
export function applyWind(mat: THREE.Material, profile: WindProfile): void {
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey(); // read before replacing onBeforeCompile (three's default prints it)
  const chunk = windVertexGlsl(profile);
  const key = windCacheKey(profile);
  mat.onBeforeCompile = (shader, renderer) => {
    Object.assign(shader.uniforms, windUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${WIND_GLSL_DECL}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${chunk}`);
    if (prev) prev.call(mat, shader, renderer);
  };
  mat.customProgramCacheKey = () => `${prevKey}|wind-${key}`;
  mat.needsUpdate = true;
}

/** Depth material for the shadow pass: same vertex wind, with the leaf photo map and alpha cutout of `source`. */
export function windDepthMaterial(source: THREE.MeshStandardMaterial, profile: WindProfile): THREE.MeshDepthMaterial {
  const depth = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: source.map ?? null,
    alphaTest: source.alphaTest,
  });
  depth.side = source.side;
  applyWind(depth, profile);
  return depth;
}

/** Profile without leaf flutter, for bark / wood parts (same main bend and branches as the leaves). */
export function woodProfile(profile: WindProfile): WindProfile {
  return { bend: profile.bend, branch: profile.branch, flutter: 0 };
}
